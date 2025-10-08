import { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../lib/supabase';
import { generatePresignedUrl } from '../../lib/storage';
import { signedUrlSchema, createErrorResponse } from '../../lib/validation';
import { SignedUrlResponse } from '../../types';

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
    const { sessionId, fileName, mimeType } = req.query;

    // Validate query parameters
    const validation = signedUrlSchema.safeParse({
      sessionId,
      fileName,
      mimeType,
    });

    if (!validation.success) {
      return res.status(400).json(
        createErrorResponse(
          'Invalid query parameters',
          'VALIDATION_ERROR',
          validation.error.errors
        )
      );
    }

    const validatedData = validation.data;

    // Verify session exists and is valid
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('session_id', validatedData.sessionId)
      .single();

    if (sessionError || !session) {
      return res.status(404).json(
        createErrorResponse('Session not found', 'SESSION_NOT_FOUND')
      );
    }

    // Check if session is expired
    const now = new Date();
    const expiresAt = new Date(session.expires_at);

    if (now > expiresAt) {
      return res.status(400).json(
        createErrorResponse('Session expired', 'SESSION_EXPIRED')
      );
    }

    // Check if session is in valid state for upload
    if (session.status === 'completed' || session.status === 'error') {
      return res.status(400).json(
        createErrorResponse(
          'Session cannot accept uploads',
          'INVALID_SESSION_STATE'
        )
      );
    }

    // Generate presigned URL
    const { uploadUrl, fileKey } = await generatePresignedUrl({
      sessionId: validatedData.sessionId,
      fileName: validatedData.fileName,
      mimeType: validatedData.mimeType,
    });

    const response: SignedUrlResponse = {
      uploadUrl,
      fileKey,
    };

    return res.status(200).json(response);
  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json(
      createErrorResponse('Internal server error', 'INTERNAL_ERROR')
    );
  }
}

