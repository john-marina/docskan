import { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../lib/supabase';
import { createErrorResponse } from '../../lib/validation';

/**
 * Session Cleaner Cron Job
 * 
 * 만료된 세션을 자동으로 정리합니다.
 * - 만료 시간이 지난 pending/uploading 세션을 'expired' 상태로 변경
 * - 24시간 이상 지난 completed/expired 세션 삭제
 * 
 * Vercel Cron 설정:
 * vercel.json에 다음 추가:
 * {
 *   "crons": [{
 *     "path": "/api/cron/session-cleaner",
 *     "schedule": "*/10 * * * *"
 *   }]
 * }
 * 
 * 또는 Supabase Edge Function으로 실행:
 * SELECT cron.schedule('session-cleanup', '*/10 * * * *', 
 *   'SELECT expire_old_sessions()');
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Cron job 인증 (보안)
  const authHeader = req.headers.authorization;
  const cronSecret = process.env.CRON_SECRET || 'dev-secret';

  if (authHeader !== `Bearer ${cronSecret}`) {
    return res.status(401).json(
      createErrorResponse('Unauthorized', 'AUTH_ERROR')
    );
  }

  try {
    const now = new Date();
    const cleanupResults = {
      expiredSessions: 0,
      deletedSessions: 0,
      errors: [] as string[],
    };

    // 1. 만료 시간이 지난 pending/uploading 세션을 'expired'로 변경
    const { data: expiredSessions, error: expireError } = await supabase
      .from('sessions')
      .update({ status: 'expired' })
      .lt('expires_at', now.toISOString())
      .in('status', ['pending', 'uploading'])
      .select('session_id');

    if (expireError) {
      console.error('Failed to expire sessions:', expireError);
      cleanupResults.errors.push(`Expire error: ${expireError.message}`);
    } else {
      cleanupResults.expiredSessions = expiredSessions?.length || 0;
    }

    // 2. 24시간 이상 지난 completed/expired/error 세션 삭제
    const cleanupThreshold = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const { data: deletedSessions, error: deleteError } = await supabase
      .from('sessions')
      .delete()
      .lt('created_at', cleanupThreshold.toISOString())
      .in('status', ['completed', 'expired', 'error'])
      .select('session_id');

    if (deleteError) {
      console.error('Failed to delete old sessions:', deleteError);
      cleanupResults.errors.push(`Delete error: ${deleteError.message}`);
    } else {
      cleanupResults.deletedSessions = deletedSessions?.length || 0;
    }

    // 3. 로깅
    console.log('Session cleanup completed:', {
      timestamp: now.toISOString(),
      expired: cleanupResults.expiredSessions,
      deleted: cleanupResults.deletedSessions,
      errors: cleanupResults.errors.length,
    });

    return res.status(200).json({
      success: true,
      message: 'Session cleanup completed',
      results: cleanupResults,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error('Session cleanup error:', error);
    return res.status(500).json(
      createErrorResponse('Session cleanup failed', 'CLEANUP_ERROR')
    );
  }
}

