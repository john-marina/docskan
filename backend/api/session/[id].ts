import { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../lib/supabase';
import { createErrorResponse } from '../../lib/validation';
import { GetSessionResponse } from '../../types';

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json(
      createErrorResponse('Method not allowed', 'METHOD_NOT_ALLOWED')
    );
  }

  try {
    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json(
        createErrorResponse('Invalid session ID', 'INVALID_SESSION_ID')
      );
    }

    // Fetch session from database
    const { data, error } = await supabase
      .from('sessions')
      .select('*')
      .eq('session_id', id)
      .single();

    if (error || !data) {
      return res.status(404).json(
        createErrorResponse('Session not found', 'SESSION_NOT_FOUND')
      );
    }

    // Check if session is expired
    const now = new Date();
    const expiresAt = new Date(data.expires_at);

    if (now > expiresAt && data.status !== 'completed') {
      // Update status to expired
      await supabase
        .from('sessions')
        .update({ status: 'expired' })
        .eq('session_id', id);

      data.status = 'expired';
    }

    const response: GetSessionResponse = {
      status: data.status,
      fileUrl: data.file_url,
      progress: data.progress,
      expiresAt: data.expires_at,
    };

    return res.status(200).json(response);
  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json(
      createErrorResponse('Internal server error', 'INTERNAL_ERROR')
    );
  }
}

