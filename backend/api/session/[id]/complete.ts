import { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../../lib/supabase';
import { getFileUrl } from '../../../lib/storage';
import { enqueueJob } from '../../../lib/queue';
import { canUseAIEnhancement } from '../../../lib/limits';
import { completeUploadSchema, createErrorResponse } from '../../../lib/validation';
import { CompleteUploadResponse } from '../../../types';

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
    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json(
        createErrorResponse('Invalid session ID', 'INVALID_SESSION_ID')
      );
    }

    // Validate request body
    const validation = completeUploadSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json(
        createErrorResponse(
          'Invalid request body',
          'VALIDATION_ERROR',
          validation.error.errors
        )
      );
    }

    const { fileKey, processingType } = validation.data;

    // Verify session exists
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('session_id', id)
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

    // Check AI enhancement permission for paid processing
    if (processingType === 'paid') {
      if (!session.user_id) {
        return res.status(403).json(
          createErrorResponse(
            'AI enhancement requires authentication',
            'AUTH_REQUIRED'
          )
        );
      }

      const canUseAI = await canUseAIEnhancement(session.user_id);
      if (!canUseAI) {
        return res.status(403).json(
          createErrorResponse(
            'AI enhancement not available in your plan',
            'PLAN_UPGRADE_REQUIRED',
            { feature: 'ai_enhancement', requiredPlan: 'Pro' }
          )
        );
      }
    }

    // Update session status to processing
    const { error: updateError } = await supabase
      .from('sessions')
      .update({
        status: 'processing',
        progress: 50,
      })
      .eq('session_id', id);

    if (updateError) {
      console.error('Failed to update session:', updateError);
      return res.status(500).json(
        createErrorResponse('Failed to update session', 'DATABASE_ERROR')
      );
    }

    // Create upload record
    const { error: uploadError } = await supabase
      .from('uploads')
      .insert({
        session_id: session.id,
        file_key: fileKey,
        processing_type: processingType,
        mime_type: 'image/jpeg', // This should be passed from client
      });

    if (uploadError) {
      console.error('Failed to create upload record:', uploadError);
    }

    // Queue async processing job
    const jobType = processingType === 'paid' ? 'ai-enhance' : 'pdf-convert';
    const jobId = await enqueueJob(jobType, {
      sessionId: id,
      fileKey,
      processingType,
    });

    console.log(`Enqueued ${jobType} job ${jobId} for session ${id}`);

    const response: CompleteUploadResponse = {
      status: 'processing',
      message: `${processingType === 'paid' ? 'AI-enhanced ' : ''}PDF conversion started`,
    };

    return res.status(200).json(response);
  } catch (error) {
    console.error('Unexpected error:', error);
    return res.status(500).json(
      createErrorResponse('Internal server error', 'INTERNAL_ERROR')
    );
  }
}

