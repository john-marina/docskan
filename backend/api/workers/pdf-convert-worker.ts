import { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../lib/supabase';
import { downloadFile, uploadFile, getFileUrl } from '../../lib/storage';
import { dequeueJob, completeJob, failJob } from '../../lib/queue';
import { convertImageToPdf } from '../process/pdf-convert';
import { createErrorResponse } from '../../lib/validation';

/**
 * PDF Conversion Worker (Free)
 * 
 * Queue에서 PDF 변환 작업을 가져와 비동기로 처리합니다.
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
    // Queue에서 PDF 변환 Job 가져오기
    const job = await dequeueJob('pdf-convert');

    if (!job) {
      return res.status(200).json({
        success: true,
        message: 'No pending jobs',
      });
    }

    console.log(`Processing PDF conversion job: ${job.id}`);

    try {
      const { sessionId, fileKey } = job.payload;

      // 1. Supabase Storage에서 원본 이미지 다운로드
      const imageBuffer = await downloadFile(fileKey);

      // 2. PDF 변환 (Free - 기본 품질)
      console.log(`Converting to PDF for session: ${sessionId}`);
      const pdfBuffer = await convertImageToPdf(imageBuffer, {
        quality: 80,
      });

      // 3. Supabase Storage에 PDF 업로드
      const pdfKey = fileKey.replace(/\.(jpg|jpeg|png)$/i, '.pdf');
      await uploadFile(pdfKey, pdfBuffer, 'application/pdf');

      // 4. 세션 업데이트
      const fileUrl = getFileUrl(pdfKey);

      await supabase
        .from('sessions')
        .update({
          status: 'completed',
          file_url: fileUrl,
          progress: 100,
        })
        .eq('session_id', sessionId);

      // 5. Job 완료 처리
      await completeJob(job.id, { fileUrl, pdfKey });

      console.log(`PDF conversion completed for session: ${sessionId}`);

      return res.status(200).json({
        success: true,
        message: 'PDF conversion completed',
        jobId: job.id,
        sessionId,
        fileUrl,
      });
    } catch (processingError: any) {
      console.error('Processing error:', processingError);

      // Job 실패 처리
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

