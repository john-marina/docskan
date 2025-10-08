export type SessionStatus =
  | 'pending'
  | 'uploading'
  | 'processing'
  | 'completed'
  | 'expired'
  | 'error';

export type ProcessingType = 'free' | 'paid';

export interface Session {
  id: string;
  session_id: string;
  qr_data: string;
  status: SessionStatus;
  file_url: string | null;
  progress: number;
  created_at: string;
  expires_at: string;
  metadata: Record<string, any>;
}

export interface Upload {
  id: string;
  session_id: string;
  file_key: string;
  file_size: number | null;
  mime_type: string | null;
  processing_type: ProcessingType;
  created_at: string;
}

export interface CreateSessionResponse {
  sessionId: string;
  qrData: string;
  expiresAt: string;
}

export interface GetSessionResponse {
  status: SessionStatus;
  fileUrl: string | null;
  progress: number;
  expiresAt: string;
}

export interface SignedUrlResponse {
  uploadUrl: string;
  fileKey: string;
}

export interface CompleteUploadRequest {
  fileKey: string;
  processingType: ProcessingType;
}

export interface CompleteUploadResponse {
  status: string;
  message: string;
}

