export interface DocskanOptions {
  apiUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  containerId?: string;
  onUploadProgress?: (progress: number) => void;
  onUploadComplete?: (fileUrl: string) => void;
  onError?: (error: Error) => void;
  onSessionExpired?: () => void;
  theme?: 'light' | 'dark';
  lang?: 'ko' | 'en';
}

export interface SessionData {
  sessionId: string;
  qrData: string;
  expiresAt: string;
}

export type SessionStatus =
  | 'pending'
  | 'uploading'
  | 'processing'
  | 'completed'
  | 'expired'
  | 'error';

export interface SessionStatusData {
  status: SessionStatus;
  fileUrl: string | null;
  progress: number;
  expiresAt: string;
}

