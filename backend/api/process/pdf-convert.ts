import { VercelRequest, VercelResponse } from '@vercel/node';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { createErrorResponse } from '../../lib/validation';

/**
 * PDF 변환 API
 * Free 기능: 이미지 → PDF 변환 + 기본 압축
 */
export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json(
      createErrorResponse('Method not allowed', 'METHOD_NOT_ALLOWED')
    );
  }

  try {
    const { imageBuffer, fileName } = req.body;

    if (!imageBuffer) {
      return res.status(400).json(
        createErrorResponse('Image buffer is required', 'MISSING_IMAGE')
      );
    }

    // Convert base64 to buffer if needed
    let buffer: Buffer;
    if (typeof imageBuffer === 'string') {
      buffer = Buffer.from(imageBuffer, 'base64');
    } else {
      buffer = Buffer.from(imageBuffer);
    }

    // Process image: compress and optimize
    const processedImage = await sharp(buffer)
      .jpeg({ quality: 80, progressive: true })
      .resize(2480, 3508, {
        // A4 size at 300 DPI
        fit: 'inside',
        withoutEnlargement: true,
      })
      .toBuffer();

    // Create PDF document
    const pdfDoc = await PDFDocument.create();
    
    // Embed image in PDF
    const jpgImage = await pdfDoc.embedJpg(processedImage);
    const { width, height } = jpgImage.scale(1);

    // Add page with image dimensions
    const page = pdfDoc.addPage([width, height]);
    page.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width,
      height,
    });

    // Save PDF
    const pdfBytes = await pdfDoc.save();

    // Return PDF as buffer
    return res.status(200).json({
      success: true,
      pdfBuffer: Buffer.from(pdfBytes).toString('base64'),
      fileName: fileName?.replace(/\.(jpg|jpeg|png)$/i, '.pdf') || 'document.pdf',
    });
  } catch (error) {
    console.error('PDF conversion error:', error);
    return res.status(500).json(
      createErrorResponse('PDF conversion failed', 'CONVERSION_ERROR')
    );
  }
}

/**
 * Helper function: Convert image to PDF (can be imported)
 */
export async function convertImageToPdf(
  imageBuffer: Buffer,
  options?: {
    quality?: number;
    maxWidth?: number;
    maxHeight?: number;
  }
): Promise<Buffer> {
  const { quality = 80, maxWidth = 2480, maxHeight = 3508 } = options || {};

  // Process image
  const processedImage = await sharp(imageBuffer)
    .jpeg({ quality, progressive: true })
    .resize(maxWidth, maxHeight, {
      fit: 'inside',
      withoutEnlargement: true,
    })
    .toBuffer();

  // Create PDF
  const pdfDoc = await PDFDocument.create();
  const jpgImage = await pdfDoc.embedJpg(processedImage);
  const { width, height } = jpgImage.scale(1);

  const page = pdfDoc.addPage([width, height]);
  page.drawImage(jpgImage, {
    x: 0,
    y: 0,
    width,
    height,
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

