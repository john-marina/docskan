import { VercelRequest } from '@vercel/node';
import { supabase } from './supabase';

export interface TrackEventParams {
  userId?: string | null;
  sessionId?: string | null;
  eventType: string;
  eventCategory?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Track an event in the analytics system
 */
export async function trackEvent(params: TrackEventParams): Promise<void> {
  try {
    await supabase.from('events').insert({
      user_id: params.userId || null,
      session_id: params.sessionId || null,
      event_type: params.eventType,
      event_category: params.eventCategory || 'general',
      details: params.details || {},
      ip_address: params.ipAddress || null,
      user_agent: params.userAgent || null,
    });
  } catch (error) {
    // Don't throw - analytics should not break the main flow
    console.error('Failed to track event:', error);
  }
}

/**
 * Extract request metadata for analytics
 */
export function getRequestMetadata(req: VercelRequest): {
  ipAddress?: string;
  userAgent?: string;
} {
  return {
    ipAddress: (req.headers['x-forwarded-for'] as string) || 
               (req.headers['x-real-ip'] as string) ||
               undefined,
    userAgent: req.headers['user-agent'] as string || undefined,
  };
}

/**
 * Analytics helper functions
 */
export const Analytics = {
  /**
   * Session events
   */
  sessionCreated: (sessionId: string, userId?: string | null, req?: VercelRequest) => {
    const metadata = req ? getRequestMetadata(req) : {};
    return trackEvent({
      sessionId,
      userId,
      eventType: 'session_created',
      eventCategory: 'session',
      ...metadata,
    });
  },

  sessionExpired: (sessionId: string, userId?: string | null) =>
    trackEvent({
      sessionId,
      userId,
      eventType: 'session_expired',
      eventCategory: 'session',
    }),

  /**
   * Upload events
   */
  uploadStarted: (sessionId: string, userId?: string | null, fileSize?: number) =>
    trackEvent({
      sessionId,
      userId,
      eventType: 'upload_started',
      eventCategory: 'upload',
      details: { file_size: fileSize },
    }),

  uploadCompleted: (
    sessionId: string,
    userId?: string | null,
    fileSize?: number,
    fileType?: string
  ) =>
    trackEvent({
      sessionId,
      userId,
      eventType: 'upload_completed',
      eventCategory: 'upload',
      details: { file_size: fileSize, file_type: fileType },
    }),

  uploadFailed: (
    sessionId: string,
    userId?: string | null,
    error: string
  ) =>
    trackEvent({
      sessionId,
      userId,
      eventType: 'upload_failed',
      eventCategory: 'upload',
      details: { error },
    }),

  /**
   * Processing events
   */
  pdfConverted: (
    sessionId: string,
    userId?: string | null,
    processingType: string,
    duration: number
  ) =>
    trackEvent({
      sessionId,
      userId,
      eventType: 'pdf_converted',
      eventCategory: 'processing',
      details: { processing_type: processingType, duration_ms: duration },
    }),

  aiEnhanced: (
    sessionId: string,
    userId: string,
    duration: number
  ) =>
    trackEvent({
      sessionId,
      userId,
      eventType: 'ai_enhanced',
      eventCategory: 'processing',
      details: { duration_ms: duration },
    }),

  /**
   * Auth events
   */
  userRegistered: (userId: string, email: string, req?: VercelRequest) => {
    const metadata = req ? getRequestMetadata(req) : {};
    return trackEvent({
      userId,
      eventType: 'user_registered',
      eventCategory: 'auth',
      details: { email },
      ...metadata,
    });
  },

  userLogin: (userId: string, email: string, req?: VercelRequest) => {
    const metadata = req ? getRequestMetadata(req) : {};
    return trackEvent({
      userId,
      eventType: 'user_login',
      eventCategory: 'auth',
      details: { email },
      ...metadata,
    });
  },

  /**
   * Billing events
   */
  planUpgraded: (userId: string, fromPlan: string, toPlan: string) =>
    trackEvent({
      userId,
      eventType: 'plan_upgraded',
      eventCategory: 'billing',
      details: { from_plan: fromPlan, to_plan: toPlan },
    }),

  planDowngraded: (userId: string, fromPlan: string, toPlan: string) =>
    trackEvent({
      userId,
      eventType: 'plan_downgraded',
      eventCategory: 'billing',
      details: { from_plan: fromPlan, to_plan: toPlan },
    }),

  billingSucceeded: (userId: string, amount: number, currency: string) =>
    trackEvent({
      userId,
      eventType: 'billing_succeeded',
      eventCategory: 'billing',
      details: { amount, currency },
    }),

  billingFailed: (userId: string, reason: string) =>
    trackEvent({
      userId,
      eventType: 'billing_failed',
      eventCategory: 'billing',
      details: { reason },
    }),

  /**
   * Error events
   */
  errorOccurred: (
    error: Error,
    context?: Record<string, any>,
    userId?: string | null,
    sessionId?: string | null
  ) =>
    trackEvent({
      userId,
      sessionId,
      eventType: 'error_occurred',
      eventCategory: 'error',
      details: {
        message: error.message,
        stack: error.stack,
        ...context,
      },
    }),

  /**
   * Limit events
   */
  sessionLimitExceeded: (userId: string, limit: number) =>
    trackEvent({
      userId,
      eventType: 'session_limit_exceeded',
      eventCategory: 'limits',
      details: { daily_limit: limit },
    }),

  planUpgradeRequired: (
    userId: string,
    feature: string,
    requiredPlan: string
  ) =>
    trackEvent({
      userId,
      eventType: 'plan_upgrade_required',
      eventCategory: 'limits',
      details: { feature, required_plan: requiredPlan },
    }),
};

