import { supabase } from './supabase';

const STORAGE_BUCKET = 'docskan-uploads';
const PRESIGNED_URL_EXPIRY = 600; // 10 minutes

export interface GeneratePresignedUrlParams {
  sessionId: string;
  fileName: string;
  mimeType: string;
}

/**
 * Generate presigned URL for upload (Supabase Storage)
 */
export async function generatePresignedUrl({
  sessionId,
  fileName,
  mimeType,
}: GeneratePresignedUrlParams): Promise<{ uploadUrl: string; fileKey: string }> {
  // Generate unique file key
  const timestamp = Date.now();
  const fileKey = `temp/${sessionId}/${timestamp}-${fileName}`;

  // Create signed upload URL using Supabase Storage
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUploadUrl(fileKey);

  if (error) {
    console.error('Failed to create signed URL:', error);
    throw new Error('Failed to create upload URL');
  }

  return {
    uploadUrl: data.signedUrl,
    fileKey: data.path,
  };
}

/**
 * Get public URL for a file
 */
export function getFileUrl(fileKey: string): string {
  const { data } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(fileKey);

  return data.publicUrl;
}

/**
 * Get signed URL for private file download
 */
export async function getSignedDownloadUrl(
  fileKey: string,
  expiresIn: number = 3600
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(fileKey, expiresIn);

  if (error) {
    throw new Error('Failed to create signed download URL');
  }

  return data.signedUrl;
}

/**
 * Download file from storage
 */
export async function downloadFile(fileKey: string): Promise<Buffer> {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .download(fileKey);

  if (error) {
    throw new Error(`Failed to download file: ${error.message}`);
  }

  // Convert Blob to Buffer
  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Upload file to storage
 */
export async function uploadFile(
  fileKey: string,
  fileBuffer: Buffer,
  mimeType: string
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(fileKey, fileBuffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Failed to upload file: ${error.message}`);
  }

  return data.path;
}

/**
 * Delete file from storage
 */
export async function deleteFile(fileKey: string): Promise<void> {
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .remove([fileKey]);

  if (error) {
    console.error('Failed to delete file:', error);
  }
}

/**
 * Delete files in a folder (bulk delete)
 */
export async function deleteFolder(folderPath: string): Promise<void> {
  const { data: files, error: listError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .list(folderPath);

  if (listError || !files) {
    console.error('Failed to list files:', listError);
    return;
  }

  const filePaths = files.map((file) => `${folderPath}/${file.name}`);

  if (filePaths.length > 0) {
    const { error: deleteError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .remove(filePaths);

    if (deleteError) {
      console.error('Failed to delete files:', deleteError);
    }
  }
}

