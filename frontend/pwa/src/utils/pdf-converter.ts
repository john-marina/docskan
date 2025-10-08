import jsPDF from 'jspdf';

/**
 * 이미지를 PDF로 변환
 */
export async function convertImageToPdf(
  imageBlob: Blob,
  options?: {
    orientation?: 'portrait' | 'landscape';
    format?: 'a4' | 'letter';
  }
): Promise<Blob> {
  const { orientation = 'portrait', format = 'a4' } = options || {};

  return new Promise((resolve, reject) => {
    try {
      const img = new Image();

      img.onload = () => {
        // Create PDF
        const pdf = new jsPDF({
          orientation,
          unit: 'px',
          format,
        });

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        // Calculate image dimensions to fit page
        let imgWidth = img.width;
        let imgHeight = img.height;
        const ratio = Math.min(pageWidth / imgWidth, pageHeight / imgHeight);

        imgWidth *= ratio;
        imgHeight *= ratio;

        // Center image on page
        const x = (pageWidth - imgWidth) / 2;
        const y = (pageHeight - imgHeight) / 2;

        // Add image to PDF
        pdf.addImage(img, 'JPEG', x, y, imgWidth, imgHeight);

        // Convert PDF to blob
        const pdfBlob = pdf.output('blob');
        resolve(pdfBlob);
      };

      img.onerror = () => {
        reject(new Error('Failed to load image'));
      };

      img.src = URL.createObjectURL(imageBlob);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * 여러 이미지를 하나의 PDF로 변환
 */
export async function convertImagesToPdf(
  imageBlobs: Blob[],
  options?: {
    orientation?: 'portrait' | 'landscape';
    format?: 'a4' | 'letter';
  }
): Promise<Blob> {
  const { orientation = 'portrait', format = 'a4' } = options || {};

  return new Promise((resolve, reject) => {
    try {
      const pdf = new jsPDF({
        orientation,
        unit: 'px',
        format,
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      let loadedImages = 0;

      imageBlobs.forEach((blob, index) => {
        const img = new Image();

        img.onload = () => {
          loadedImages++;

          // Add new page for images after the first
          if (index > 0) {
            pdf.addPage();
          }

          // Calculate image dimensions
          let imgWidth = img.width;
          let imgHeight = img.height;
          const ratio = Math.min(pageWidth / imgWidth, pageHeight / imgHeight);

          imgWidth *= ratio;
          imgHeight *= ratio;

          // Center image
          const x = (pageWidth - imgWidth) / 2;
          const y = (pageHeight - imgHeight) / 2;

          // Add image to current page
          pdf.addImage(img, 'JPEG', x, y, imgWidth, imgHeight);

          // If all images loaded, resolve with PDF blob
          if (loadedImages === imageBlobs.length) {
            const pdfBlob = pdf.output('blob');
            resolve(pdfBlob);
          }
        };

        img.onerror = () => {
          reject(new Error(`Failed to load image ${index + 1}`));
        };

        img.src = URL.createObjectURL(blob);
      });
    } catch (error) {
      reject(error);
    }
  });
}

