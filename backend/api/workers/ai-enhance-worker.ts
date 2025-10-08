import { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../lib/supabase';
import { downloadFile, uploadFile, getFileUrl } from '../../lib/storage';
import { dequeueJob, completeJob, failJob } from '../../lib/queue';
import { enhanceDocumentImage } from '../process/ai-enhance';
import { convertImageToPdf } from '../process/pdf-convert';
import { createErrorResponse } from '../../lib/validation';

/**
 * AI Enhancement Worker
 * 
 * Queue에서 AI 보정 작업을 가져와 비동기로 처리합니다.
 * 
 * Vercel Cron 설정:
 * {
 *   "crons": [{
 *     "path": "/api/workers/ai-enhance-worker",
 *     "schedule": "* * * * *"
 *   }]
 * }
 * 
 * 또는 별도 Worker 서버에서 폴링 실행
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  // Worker 인증
  const authHeader = req.headers.authorization;
  const workerSecret = process.env.WORKER_SECRET || 'dev-secret';

  if (authHeader !== `Bearer ${workerSecret}`) {
    return res.status(401).json(
      createErrorResponse('Unauthorized', 'AUTH_ERROR')
    );
  }

  try {
    // Queue에서 AI 보정 Job 가져오기
    const job = await dequeueJob('ai-enhance');

    if (!job) {
      return res.status(200).json({
        success: true,
        message: 'No pending jobs',
      });
    }

    console.log(`Processing AI enhancement job: ${job.id}`);

    try {
      const { sessionId, fileKey, processingType } = job.payload;

      // 1. Supabase Storage에서 원본 이미지 다운로드
      const imageBuffer = await downloadFile(fileKey);

      // 2. AI 보정 처리
      console.log(`Enhancing image for session: ${sessionId}`);
      const enhancedBuffer = await enhanceDocumentImage(imageBuffer);

      // 3. PDF 변환
      console.log(`Converting to PDF for session: ${sessionId}`);
      const pdfBuffer = await convertImageToPdf(enhancedBuffer, {
        quality: processingType === 'paid' ? 92 : 80,
      });

      // 4. Supabase Storage에 PDF 업로드
      const pdfKey = fileKey.replace(/\.(jpg|jpeg|png)$/i, '.pdf');
      await uploadFile(pdfKey, pdfBuffer, 'application/pdf');

      // 5. 세션 업데이트
      const fileUrl = getFileUrl(pdfKey);

      await supabase
        .from('sessions')
        .update({
          status: 'completed',
          file_url: fileUrl,
          progress: 100,
        })
        .eq('session_id', sessionId);

      // 6. Job 완료 처리
      await completeJob(job.id, { fileUrl, pdfKey });

      console.log(`AI enhancement completed for session: ${sessionId}`);

      return res.status(200).json({
        success: true,
        message: 'AI enhancement completed',
        jobId: job.id,
        sessionId,
        fileUrl,
      });
    } catch (processingError: any) {
      console.error('Processing error:', processingError);

      // Job 실패 처리 (재시도 가능)
      await failJob(
        job.id,
        processingError.message || 'Processing failed',
        true
      );

      // 세션 에러 상태로 변경
      if (job.payload.sessionId) {
        await supabase
          .from('sessions')
          .update({
            status: 'error',
            metadata: {
              error: processingError.message,
            },
          })
          .eq('session_id', job.payload.sessionId);
      }

      return res.status(500).json({
        success: false,
        message: 'Processing failed',
        jobId: job.id,
        error: processingError.message,
      });
    }
  } catch (error: any) {
    console.error('Worker error:', error);
    return res.status(500).json(
      createErrorResponse('Worker error', 'WORKER_ERROR', error.message)
    );
  }
}

