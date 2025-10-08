import { supabase } from './supabase';
import { getUserPlan } from './auth';

/**
 * Check if user can create a new session (daily limit check)
 */
export async function checkSessionLimit(userId: string): Promise<boolean> {
  try {
    const plan = await getUserPlan(userId);
    
    if (!plan) {
      // No plan found, default to free plan limit
      return await checkDailySessionCount(userId, 10);
    }

    // -1 means unlimited
    if (plan.session_limit_daily === -1) {
      return true;
    }

    return await checkDailySessionCount(userId, plan.session_limit_daily);
  } catch (error) {
    console.error('Failed to check session limit:', error);
    return false;
  }
}

/**
 * Check daily session count against limit
 */
async function checkDailySessionCount(userId: string, limit: number): Promise<boolean> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const { count, error } = await supabase
    .from('sessions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', today.toISOString());

  if (error) {
    console.error('Failed to count sessions:', error);
    return false;
  }

  return (count || 0) < limit;
}

/**
 * Check if user can use AI enhancement feature
 */
export async function canUseAIEnhancement(userId: string): Promise<boolean> {
  try {
    const plan = await getUserPlan(userId);
    return plan?.ai_enhance_enabled || false;
  } catch (error) {
    console.error('Failed to check AI enhancement permission:', error);
    return false;
  }
}

/**
 * Get user's remaining sessions for today
 */
export async function getRemainingSessionsToday(userId: string): Promise<number> {
  try {
    const plan = await getUserPlan(userId);
    
    if (!plan) {
      return 0;
    }

    // -1 means unlimited
    if (plan.session_limit_daily === -1) {
      return -1; // Unlimited
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { count } = await supabase
      .from('sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', today.toISOString());

    const remaining = plan.session_limit_daily - (count || 0);
    return Math.max(0, remaining);
  } catch (error) {
    console.error('Failed to get remaining sessions:', error);
    return 0;
  }
}

/**
 * Get max file size for user
 */
export async function getMaxFileSize(userId: string): Promise<number> {
  try {
    const plan = await getUserPlan(userId);
    return plan?.max_file_size || 15728640; // Default 15MB
  } catch (error) {
    console.error('Failed to get max file size:', error);
    return 15728640;
  }
}

/**
 * Check if file size is within user's limit
 */
export async function isFileSizeAllowed(
  userId: string,
  fileSize: number
): Promise<boolean> {
  const maxSize = await getMaxFileSize(userId);
  return fileSize <= maxSize;
}

