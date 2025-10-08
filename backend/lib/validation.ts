import { z } from 'zod';

const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '15728640'); // 15MB default
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export const createSessionSchema = z.object({
  metadata: z.record(z.any()).optional(),
});

export const signedUrlSchema = z.object({
  sessionId: z.string().uuid(),
  fileName: z.string().min(1).max(255),
  mimeType: z.enum(['image/jpeg', 'image/png', 'application/pdf']),
});

export const completeUploadSchema = z.object({
  fileKey: z.string().min(1),
  processingType: z.enum(['free', 'paid']),
});

export function validateFileSize(size: number): boolean {
  return size <= MAX_FILE_SIZE;
}

export function validateMimeType(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.includes(mimeType);
}

export interface ApiError {
  error: string;
  code: string;
  details?: any;
}

export function createErrorResponse(
  error: string,
  code: string,
  details?: any
): ApiError {
  return {
    error,
    code,
    ...(details && { details }),
  };
}

