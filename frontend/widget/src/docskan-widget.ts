import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import QRCode from 'qrcode';
import {
  DocskanOptions,
  SessionData,
  SessionStatusData,
} from './types';
import { WIDGET_STYLES } from './styles';

export class DocskanWidget {
  private options: DocskanOptions;
  private sessionId: string | null = null;
  private supabase: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private container: HTMLElement | null = null;
  private modalElement: HTMLElement | null = null;

  constructor(options: DocskanOptions) {
    this.options = {
      theme: 'light',
      lang: 'ko',
      ...options,
    };

    // Initialize Supabase client
    this.supabase = createClient(
      this.options.supabaseUrl,
      this.options.supabaseAnonKey
    );
  }

  /**
   * Initialize widget and create session
   */
  async init(): Promise<void> {
    try {
      // Find or create container
      if (this.options.containerId) {
        this.container = document.getElementById(this.options.containerId);
        if (!this.container) {
          throw new Error(`Container with id "${this.options.containerId}" not found`);
        }
      }

      // Create session
      const session = await this.createSession();
      this.sessionId = session.sessionId;

      // Subscribe to realtime updates
      await this.subscribeToSession(session.sessionId);

      // Render QR modal (hidden by default)
      this.renderButton();
    } catch (error) {
      this.handleError(error as Error);
    }
  }

  /**
   * Show QR code modal
   */
  async showQRCode(): Promise<void> {
    if (!this.sessionId) {
      throw new Error('Session not initialized. Call init() first.');
    }

    // Create new session for each scan
    const session = await this.createSession();
    this.sessionId = session.sessionId;

    // Resubscribe to new session
    if (this.channel) {
      await this.channel.unsubscribe();
    }
    await this.subscribeToSession(session.sessionId);

    // Render modal
    await this.renderModal(session.qrData, session.expiresAt);
  }

  /**
   * Create new session via API
   */
  private async createSession(): Promise<SessionData> {
    const response = await fetch(`${this.options.apiUrl}/api/session/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    if (!response.ok) {
      throw new Error('Failed to create session');
    }

    return await response.json();
  }

  /**
   * Subscribe to session updates via Supabase Realtime
   */
  private async subscribeToSession(sessionId: string): Promise<void> {
    if (!this.supabase) return;

    this.channel = this.supabase
      .channel(`session:${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'sessions',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          this.handleSessionUpdate(payload.new as any);
        }
      )
      .subscribe();
  }

  /**
   * Handle session updates from Realtime
   */
  private handleSessionUpdate(session: any): void {
    const { status, file_url, progress } = session;

    // Update progress
    if (progress && this.options.onUploadProgress) {
      this.options.onUploadProgress(progress);
    }

    // Update UI
    this.updateModalProgress(status, progress);

    // Handle completion
    if (status === 'completed' && file_url) {
      if (this.options.onUploadComplete) {
        this.options.onUploadComplete(file_url);
      }
      this.closeModal();
    }

    // Handle expiration
    if (status === 'expired') {
      if (this.options.onSessionExpired) {
        this.options.onSessionExpired();
      }
      this.closeModal();
    }

    // Handle error
    if (status === 'error') {
      this.handleError(new Error('Upload failed'));
      this.closeModal();
    }
  }

  /**
   * Render scan button
   */
  private renderButton(): void {
    if (!this.container) return;

    const button = document.createElement('button');
    button.id = 'docskan-button';
    button.textContent = this.options.lang === 'ko' ? '문서 스캔' : 'Scan Document';
    button.onclick = () => this.showQRCode();

    this.container.appendChild(button);
  }

  /**
   * Render QR code modal
   */
  private async renderModal(qrData: string, expiresAt: string): Promise<void> {
    // Inject styles
    this.injectStyles();

    // Create modal
    const modal = document.createElement('div');
    modal.id = 'docskan-modal';
    modal.className = `docskan-modal ${this.options.theme}`;
    modal.innerHTML = `
      <div class="docskan-modal-content">
        <div class="docskan-modal-header">
          <h3>${this.options.lang === 'ko' ? '모바일로 스캔하세요' : 'Scan with Mobile'}</h3>
          <button class="docskan-close" onclick="this.closest('.docskan-modal').remove()">×</button>
        </div>
        <div class="docskan-modal-body">
          <div id="docskan-qr-code"></div>
          <p class="docskan-instructions">
            ${this.options.lang === 'ko'
              ? '모바일 카메라로 QR 코드를 스캔하세요'
              : 'Scan this QR code with your mobile camera'}
          </p>
          <div class="docskan-progress" style="display: none;">
            <div class="docskan-progress-bar">
              <div class="docskan-progress-fill" style="width: 0%"></div>
            </div>
            <p class="docskan-status"></p>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalElement = modal;

    // Generate QR code
    const qrContainer = document.getElementById('docskan-qr-code');
    if (qrContainer) {
      const canvas = await QRCode.toCanvas(qrData, {
        width: 300,
        margin: 2,
      });
      qrContainer.appendChild(canvas);
    }

    // Set expiry timer
    this.startExpiryTimer(expiresAt);
  }

  /**
   * Update modal progress
   */
  private updateModalProgress(status: string, progress: number): void {
    if (!this.modalElement) return;

    const progressContainer = this.modalElement.querySelector('.docskan-progress') as HTMLElement;
    const progressFill = this.modalElement.querySelector('.docskan-progress-fill') as HTMLElement;
    const statusText = this.modalElement.querySelector('.docskan-status') as HTMLElement;

    if (progressContainer && progressFill && statusText) {
      progressContainer.style.display = 'block';
      progressFill.style.width = `${progress}%`;

      const statusMessages: Record<string, Record<string, string>> = {
        uploading: { ko: '업로드 중...', en: 'Uploading...' },
        processing: { ko: 'PDF 변환 중...', en: 'Converting to PDF...' },
        completed: { ko: '완료!', en: 'Completed!' },
      };

      const lang = this.options.lang || 'ko';
      statusText.textContent = statusMessages[status]?.[lang] || status;
    }
  }

  /**
   * Close modal
   */
  private closeModal(): void {
    if (this.modalElement) {
      this.modalElement.remove();
      this.modalElement = null;
    }
  }

  /**
   * Start expiry timer
   */
  private startExpiryTimer(expiresAt: string): void {
    const expiryTime = new Date(expiresAt).getTime();
    const checkExpiry = () => {
      const now = Date.now();
      if (now >= expiryTime) {
        if (this.options.onSessionExpired) {
          this.options.onSessionExpired();
        }
        this.closeModal();
      }
    };

    const interval = setInterval(checkExpiry, 1000);

    // Clear interval when modal is closed
    if (this.modalElement) {
      const observer = new MutationObserver((mutations) => {
        if (!document.body.contains(this.modalElement)) {
          clearInterval(interval);
          observer.disconnect();
        }
      });
      observer.observe(document.body, { childList: true });
    }
  }

  /**
   * Inject widget styles
   */
  private injectStyles(): void {
    if (document.getElementById('docskan-styles')) return;

    const styleSheet = document.createElement('style');
    styleSheet.id = 'docskan-styles';
    styleSheet.textContent = WIDGET_STYLES;
    document.head.appendChild(styleSheet);
  }

  /**
   * Handle errors
   */
  private handleError(error: Error): void {
    console.error('Docskan Error:', error);
    if (this.options.onError) {
      this.options.onError(error);
    }
  }

  /**
   * Destroy widget and cleanup
   */
  async destroy(): Promise<void> {
    // Unsubscribe from realtime
    if (this.channel) {
      await this.channel.unsubscribe();
      this.channel = null;
    }

    // Remove modal
    this.closeModal();

    // Clear container
    if (this.container) {
      this.container.innerHTML = '';
    }

    this.sessionId = null;
  }
}

