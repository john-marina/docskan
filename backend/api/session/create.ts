import { VercelRequest, VercelResponse } from '@vercel/node';
import { nanoid } from 'nanoid';
import { supabase } from '../../lib/supabase';
import { getCurrentUser } from '../../lib/auth';
import { checkSessionLimit, getRemainingSessionsToday } from '../../lib/limits';
import { createSessionSchema, createErrorResponse } from '../../lib/validation';
import { CreateSessionResponse } from '../../types';

const SESSION_TTL = parseInt(process.env.SESSION_TTL || '1800'); // 30 minutes default
const PWA_URL = process.env.NEXT_PUBLIC_PWA_URL || 'http://localhost:3001';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json(
      createErrorResponse('Method not allowed', 'METHOD_NOT_ALLOWED')
    );
  }

  try {
    // Validate request body
    const validation = createSessionSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json(
        createErrorResponse(
          'Invalid request body',
          'VALIDATION_ERROR',
          validation.error.errors
        )
      );
    }

    const { metadata = {} } = validation.data;

    // Get current user (optional - supports both auth'd and anonymous)
    const user = await getCurrentUser(req);
    const userId = user?.id || null;

    // If authenticated, check session limit
    if (userId) {
      const canCreate = await checkSessionLimit(userId);
      if (!canCreate) {
        const remaining = await getRemainingSessionsToday(userId);
        return res.status(429).json(
          createErrorResponse(
            'Daily session limit exceeded',
            'SESSION_LIMIT_EXCEEDED',
            { remaining }
          )
        );
      }
    }

    // Generate unique session ID
    const sessionId = nanoid(32);

    // Create QR data (URL to PWA with session ID)
    const qrData = `${PWA_URL}/scan?sid=${sessionId}`;

    // Calculate expiry time
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL * 1000);

    // Insert session into database (with user_id if authenticated)
    const { data, error } = await supabase
      .from('sessions')
      .insert({
        session_id: sessionId,
        qr_data: qrData,
        status: 'pending',
        user_id: userId,
        expires_at: expiresAt.toISOString(),
        metadata,
      })
      .select()
      .single();

    if (error) {
      console.error('Supabase error:', error);
      return res.status(500).json(
        createErrorResponse('Failed to create session', 'DATABASE_ERROR')
      );
    }

    const response: CreateSessionResponse = {
      sessionId: data.session_id,
      qrData: data.qr_data,
      expiresAt: data.expires_at,
    };

    return res.status(201).json(response);
  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json(
      createErrorResponse('Internal server error', 'INTERNAL_ERROR')
    );
  }
}

