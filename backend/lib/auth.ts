import { VercelRequest } from '@vercel/node';
import { supabase } from './supabase';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  plan_id?: string;
}

export interface UserPlan {
  name: string;
  session_limit_daily: number;
  ai_enhance_enabled: boolean;
  max_file_size: number;
}

/**
 * Get current user from request
 */
export async function getCurrentUser(req: VercelRequest): Promise<AuthUser | null> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return null;

    const token = authHeader.replace('Bearer ', '').trim();
    if (!token) return null;

    // Verify token with Supabase Auth
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return null;
    }

    // Get user profile
    const { data: profile } = await supabase
      .from('users')
      .select('id, email, name, plan_id')
      .eq('id', user.id)
      .single();

    return profile || {
      id: user.id,
      email: user.email || '',
    };
  } catch (error) {
    console.error('Auth error:', error);
    return null;
  }
}

/**
 * Require authentication (throws if not authenticated)
 */
export async function requireAuth(req: VercelRequest): Promise<AuthUser> {
  const user = await getCurrentUser(req);
  
  if (!user) {
    throw new Error('Unauthorized');
  }
  
  return user;
}

/**
 * Get user's current plan
 */
export async function getUserPlan(userId: string): Promise<UserPlan | null> {
  try {
    const { data, error } = await supabase
      .from('users')
      .select(`
        plan_id,
        plans:plan_id (
          name,
          session_limit_daily,
          ai_enhance_enabled,
          max_file_size
        )
      `)
      .eq('id', userId)
      .single();

    if (error || !data || !data.plans) {
      return null;
    }

    return data.plans as any;
  } catch (error) {
    console.error('Failed to get user plan:', error);
    return null;
  }
}

/**
 * Check if user is authenticated (boolean)
 */
export async function isAuthenticated(req: VercelRequest): Promise<boolean> {
  const user = await getCurrentUser(req);
  return user !== null;
}

/**
 * Get user ID from request
 */
export async function getUserId(req: VercelRequest): Promise<string | null> {
  const user = await getCurrentUser(req);
  return user?.id || null;
}

