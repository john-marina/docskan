/**
 * Widget Configuration Types and Defaults
 */

export interface WidgetConfig {
  // Required
  apiUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;

  // Optional
  containerId?: string;
  theme?: 'light' | 'dark';
  language?: 'ko' | 'en';
  auto?: boolean;
  userToken?: string;
  enableAI?: boolean;

  // Callbacks
  onUploadProgress?: (progress: number) => void;
  onUploadComplete?: (fileUrl: string) => void;
  onError?: (error: Error) => void;
  onSessionExpired?: () => void;
}

export const DEFAULT_CONFIG: Partial<WidgetConfig> = {
  theme: 'light',
  language: 'ko',
  auto: false,
  enableAI: false,
};

/**
 * Parse config from data attributes
 */
export function parseDataAttributes(element: HTMLElement): Partial<WidgetConfig> {
  return {
    containerId: element.id,
    theme: (element.dataset.theme as 'light' | 'dark') || 'light',
    language: (element.dataset.lang as 'ko' | 'en') || 'ko',
    auto: element.dataset.auto === 'true',
    apiUrl: element.dataset.apiUrl,
    supabaseUrl: element.dataset.supabaseUrl,
    supabaseAnonKey: element.dataset.supabaseAnonKey,
    userToken: element.dataset.userToken,
    enableAI: element.dataset.enableAi === 'true',
  };
}

/**
 * Merge user config with defaults
 */
export function mergeConfig(
  userConfig: Partial<WidgetConfig>,
  defaults: Partial<WidgetConfig> = DEFAULT_CONFIG
): WidgetConfig {
  return {
    ...defaults,
    ...userConfig,
  } as WidgetConfig;
}

