/**
 * AI 기반 이미지 보정
 * 
 * Phase 1: 클라이언트 사이드 기본 보정
 * Phase 2: 백엔드 AI API 호출로 업그레이드
 */

/**
 * 클라이언트 사이드 기본 이미지 보정
 */
export async function enhanceImageClient(imageBlob: Blob): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Failed to get canvas context'));
      return;
    }

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;

      // Draw original image
      ctx.drawImage(img, 0, 0);

      // Get image data
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // Apply basic enhancements
      // 1. Increase contrast
      // 2. Adjust brightness
      // 3. Sharpen

      const contrast = 1.2; // 20% increase
      const brightness = 10; // +10 brightness

      for (let i = 0; i < data.length; i += 4) {
        // Apply contrast and brightness
        data[i] = clamp(contrast * (data[i] - 128) + 128 + brightness); // R
        data[i + 1] = clamp(contrast * (data[i + 1] - 128) + 128 + brightness); // G
        data[i + 2] = clamp(contrast * (data[i + 2] - 128) + 128 + brightness); // B
      }

      // Put modified image data back
      ctx.putImageData(imageData, 0, 0);

      // Convert canvas to blob
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to create blob from canvas'));
          }
        },
        'image/jpeg',
        0.95
      );
    };

    img.onerror = reject;
    img.src = URL.createObjectURL(imageBlob);
  });
}

/**
 * 서버 사이드 AI 보정 (백엔드 API 호출)
 */
export async function enhanceImageServer(
  imageBlob: Blob,
  apiUrl: string
): Promise<Blob> {
  // Convert blob to base64
  const base64 = await blobToBase64(imageBlob);

  // Call backend AI enhancement API
  const response = await fetch(`${apiUrl}/api/process/ai-enhance`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      imageBuffer: base64.split(',')[1], // Remove data:image/jpeg;base64, prefix
    }),
  });

  if (!response.ok) {
    throw new Error('AI enhancement failed');
  }

  const result = await response.json();

  // Convert enhanced base64 back to blob
  return base64ToBlob(`data:image/jpeg;base64,${result.enhancedBuffer}`);
}

/**
 * Helper: Clamp value between 0-255
 */
function clamp(value: number): number {
  return Math.max(0, Math.min(255, value));
}

/**
 * Helper: Blob to Base64
 */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert blob to base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Helper: Base64 to Blob
 */
function base64ToBlob(base64: string): Blob {
  const byteString = atob(base64.split(',')[1]);
  const arrayBuffer = new ArrayBuffer(byteString.length);
  const uint8Array = new Uint8Array(arrayBuffer);

  for (let i = 0; i < byteString.length; i++) {
    uint8Array[i] = byteString.charCodeAt(i);
  }

  return new Blob([arrayBuffer], { type: 'image/jpeg' });
}

