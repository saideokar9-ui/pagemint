import { PDFDocument } from 'pdf-lib';

// Page size presets in points (1 inch = 72 points)
const PAGE_SIZES: Record<string, { width: number; height: number }> = {
  A4: { width: 595.28, height: 841.89 },
  Letter: { width: 612, height: 792 },
};

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'convert' | 'cancel' | 'worker_ready';
  data?: {
    files: File[];
    pageSize: 'fit' | 'A4' | 'Letter';
    orientation: 'auto' | 'portrait' | 'landscape';
    margin: 'none' | 'small' | 'medium';
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress';
  data?: Blob;
  progress?: number;
  error?: string;
}

// Margin values in points
const MARGIN_POINTS: Record<string, number> = {
  none: 0,
  small: 36,   // 0.5 inch
  medium: 72,  // 1 inch
};

// Draw an image onto a canvas and return the PNG blob (handles WebP and canvas fallback)
async function imageToPngBlob(img: HTMLImageElement): Promise<Blob> {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  let canvas: HTMLCanvasElement;
  if (typeof OffscreenCanvas !== 'undefined') {
    const offscreen = new OffscreenCanvas(width, height);
    const ctx = offscreen.getContext('2d');
    if (!ctx) throw new Error('Could not get OffscreenCanvas context');
    ctx.drawImage(img, 0, 0);
    const blob = await offscreen.convertToBlob({ type: 'image/png' });
    return blob;
  }

  canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get canvas context');
  ctx.drawImage(img, 0, 0);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to convert image to blob'));
    }, 'image/png');
  });
}

// Worker implementation
const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<any> {
    switch (type) {
      case 'convert':
        return this.convertImagesToPdf(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async convertImagesToPdf(data?: {
    files: File[];
    pageSize: 'fit' | 'A4' | 'Letter';
    orientation: 'auto' | 'portrait' | 'landscape';
    margin: 'none' | 'small' | 'medium';
  }): Promise<Blob> {
    if (!data) throw new Error('No convert data provided');

    const { files, pageSize, orientation, margin } = data;

    if (!files || files.length === 0) {
      throw new Error('No images provided');
    }

    try {
      const pdfDoc = await PDFDocument.create();
      const totalFiles = files.length;
      const marginPts = MARGIN_POINTS[margin] ?? 0;

      for (let i = 0; i < totalFiles; i++) {
        const file = files[i];

        // Validate file type
        const fileType = file.type.toLowerCase();
        const isSupported =
          fileType === 'image/jpeg' ||
          fileType === 'image/jpg' ||
          fileType === 'image/png' ||
          fileType === 'image/webp';

        if (!isSupported) {
          throw new Error(`Unsupported file type: ${file.name}`);
        }

        if (file.size === 0) {
          throw new Error(`File "${file.name}" is empty (0 bytes)`);
        }

        // Load image via browser image loader (works for PNG/JPG/WebP in modern browsers)
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error(`Failed to load image: ${file.name}`));
          image.src = URL.createObjectURL(file);
        });

        // Get dimensions
        const imgWidth = img.naturalWidth || img.width;
        const imgHeight = img.naturalHeight || img.height;

        // Determine page size
        let pageWidth: number;
        let pageHeight: number;

        if (pageSize === 'fit') {
          pageWidth = imgWidth + marginPts * 2;
          pageHeight = imgHeight + marginPts * 2;
        } else {
          const base = PAGE_SIZES[pageSize];
          pageWidth = base.width;
          pageHeight = base.height;

          // Apply orientation
          const isLandscape = imgWidth > imgHeight;
          const wantsLandscape = orientation === 'landscape';
          const wantsPortrait = orientation === 'portrait';

          let shouldBeLandscape = isLandscape;
          if (wantsLandscape) shouldBeLandscape = true;
          if (wantsPortrait) shouldBeLandscape = false;

          if (shouldBeLandscape && pageWidth < pageHeight) {
            [pageWidth, pageHeight] = [pageHeight, pageWidth];
          } else if (!shouldBeLandscape && pageWidth > pageHeight) {
            [pageWidth, pageHeight] = [pageHeight, pageWidth];
          }
        }

        // Add page to PDF
        const page = pdfDoc.addPage([pageWidth, pageHeight]);

        // Embed image (convert to PNG blob first to handle WebP and canvas)
        const pngBlob = await imageToPngBlob(img);
        const pngArrayBuffer = await pngBlob.arrayBuffer();
        const pdfImage = await pdfDoc.embedPng(pngArrayBuffer);

        // Calculate image placement with margins
        const imgAspect = imgWidth / imgHeight;
        const pageAspect = (pageWidth - marginPts * 2) / (pageHeight - marginPts * 2);
        let drawWidth: number;
        let drawHeight: number;

        if (imgAspect > pageAspect) {
          drawWidth = pageWidth - marginPts * 2;
          drawHeight = drawWidth / imgAspect;
        } else {
          drawHeight = pageHeight - marginPts * 2;
          drawWidth = drawHeight * imgAspect;
        }

        const x = (pageWidth - drawWidth) / 2;
        const y = (pageHeight - drawHeight) / 2;

        page.drawImage(pdfImage, {
          x,
          y,
          width: drawWidth,
          height: drawHeight,
        });

        // Report progress
        const progress = ((i + 1) / totalFiles) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // Save the PDF
      const pdfBytes = await pdfDoc.save();
      return new Blob([pdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
    } catch (error) {
      console.error('Convert error:', error);
      throw error;
    }
  },

  cancelOperation(): void {
    self.postMessage({ type: 'cancelled' } as unknown as WorkerResponse);
  }
};

// Handle incoming messages from main thread
self.onmessage = async (event) => {
  try {
    const result = await worker.handleMessage(event.data);
    self.postMessage({ type: 'success', data: result } as unknown as WorkerResponse);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    self.postMessage({ type: 'error', error: errorMessage } as unknown as WorkerResponse);
  }
};

// Notify main thread that worker is ready
self.postMessage({ type: 'worker_ready' } as unknown as WorkerResponse);
