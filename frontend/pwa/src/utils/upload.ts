const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Get presigned URL from backend
 */
async function getPresignedUrl(
  sessionId: string,
  fileName: string,
  mimeType: string
): Promise<{ uploadUrl: string; fileKey: string }> {
  const response = await fetch(
    `${API_URL}/api/upload/signed-url?sessionId=${sessionId}&fileName=${encodeURIComponent(
      fileName
    )}&mimeType=${encodeURIComponent(mimeType)}`,
    {
      method: 'GET',
    }
  );

  if (!response.ok) {
    throw new Error('Failed to get presigned URL');
  }

  return await response.json();
}

/**
 * Upload image to S3 using presigned URL
 */
export async function uploadImage(
  imageBlob: Blob,
  fileName: string,
  sessionId: string,
  onProgress?: (progress: number) => void
): Promise<string> {
  // Get presigned URL
  const { uploadUrl, fileKey } = await getPresignedUrl(
    sessionId,
    fileName,
    imageBlob.type || 'image/jpeg'
  );

  // Upload to S3
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    // Track upload progress
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        const progress = (event.loaded / event.total) * 100;
        onProgress(progress);
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        resolve(fileKey);
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => {
      reject(new Error('Upload failed'));
    });

    xhr.addEventListener('abort', () => {
      reject(new Error('Upload aborted'));
    });

    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', imageBlob.type || 'image/jpeg');
    xhr.send(imageBlob);
  });
}

/**
 * Upload PDF to S3 using presigned URL
 */
export async function uploadPdf(
  pdfBlob: Blob,
  fileName: string,
  sessionId: string,
  onProgress?: (progress: number) => void
): Promise<string> {
  return uploadImage(pdfBlob, fileName, sessionId, onProgress);
}

