import { PDFDocument, degrees, rgb } from 'pdf-lib';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'watermark' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    watermarkText: string;
    fontSize: number;
    opacity: number;
    rotation: number;
    color: { r: number; g: number; b: number };
    position: 'center' | 'diagonal' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    pageRanges: string[]; // e.g. ['1-3', '5']
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress';
  data?: Blob;
  progress?: number;
  error?: string;
}

// Parse page ranges into 0-based page indices
function parsePageRanges(ranges: string[], totalPages: number): number[] {
  const pages: Set<number> = new Set();

  for (const range of ranges) {
    const trimmed = range.trim();
    if (!trimmed) continue;

    if (trimmed.includes('-')) {
      const parts = trimmed.split('-');
      if (parts.length !== 2) {
        throw new Error(`Invalid page range: "${trimmed}"`);
      }
      const start = parseInt(parts[0], 10);
      const end = parseInt(parts[1], 10);

      if (isNaN(start) || isNaN(end)) {
        throw new Error(`Invalid page range: "${trimmed}"`);
      }
      if (start < 1 || end > totalPages || start > end) {
        throw new Error(`Page range "${trimmed}" is out of bounds (1-${totalPages})`);
      }

      for (let p = start - 1; p <= end - 1; p++) {
        pages.add(p);
      }
    } else {
      const page = parseInt(trimmed, 10);
      if (isNaN(page)) {
        throw new Error(`Invalid page number: "${trimmed}"`);
      }
      if (page < 1 || page > totalPages) {
        throw new Error(`Page ${page} is out of bounds (1-${totalPages})`);
      }
      pages.add(page - 1);
    }
  }

  return Array.from(pages).sort((a, b) => a - b);
}

// Worker implementation
const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<any> {
    switch (type) {
      case 'watermark':
        return this.applyWatermark(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async applyWatermark(data?: {
    file: File;
    watermarkText: string;
    fontSize: number;
    opacity: number;
    rotation: number;
    color: { r: number; g: number; b: number };
    position: 'center' | 'diagonal' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
    pageRanges: string[];
  }): Promise<Blob> {
    if (!data) throw new Error('No watermark data provided');

    const { file, watermarkText, fontSize, opacity, rotation, color, position, pageRanges } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    if (!watermarkText || watermarkText.trim().length === 0) {
      throw new Error('Watermark text is empty');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const totalPages = pdfDoc.getPageCount();

      const pagesToWatermark = parsePageRanges(pageRanges, totalPages);

      if (pagesToWatermark.length === 0) {
        throw new Error('No pages selected for watermarking');
      }

      // Load the watermark text as an embedded font (using standard Helvetica)
      const font = await pdfDoc.embedFont('Helvetica');

      for (let i = 0; i < pagesToWatermark.length; i++) {
        const pageIndex = pagesToWatermark[i];
        const page = pdfDoc.getPage(pageIndex);
        const { width, height } = page.getSize();

        // Calculate watermark placement based on position
        const textWidth = font.widthOfTextAtSize(watermarkText, fontSize);
        const textHeight = fontSize;

        let x: number;
        let y: number;
        let angle: number = rotation;

        switch (position) {
          case 'center':
            x = (width - textWidth) / 2;
            y = (height - textHeight) / 2;
            angle = 0;
            break;
          case 'top-left':
            x = 50;
            y = height - fontSize - 50;
            angle = rotation;
            break;
          case 'top-right':
            x = width - textWidth - 50;
            y = height - fontSize - 50;
            angle = rotation;
            break;
          case 'bottom-left':
            x = 50;
            y = 50;
            angle = rotation;
            break;
          case 'bottom-right':
            x = width - textWidth - 50;
            y = 50;
            angle = rotation;
            break;
          case 'diagonal': {
            // Tile the watermark across the page
            const tileSpacingX = 250;
            const tileSpacingY = 250;
            let offsetY = 0;
            let tileY = 0;
            let first = true;

            while (tileY < height + tileSpacingY) {
              let tileX = offsetY * (tileSpacingX / 2);
              while (tileX < width + tileSpacingX) {
                if (first || i > 0) {
                  // For simplicity in diagonal mode, place text centered on page
                  // with rotation. The tiling is visual only; pdf-lib drawText
                  // handles each tile.
                }
                const tx = (width - textWidth) / 2;
                const ty = (height - textHeight) / 2 + tileY;
                page.drawText(watermarkText, {
                  x: tx,
                  y: ty,
                  size: fontSize,
                  font,
                  color: rgb(color.r, color.g, color.b),
                  opacity,
                  rotate: degrees(angle),
                });
                tileX += tileSpacingX;
              }
              tileY += tileSpacingY;
              offsetY += 1;
            }
            // Mark progress
            const progress = ((i + 1) / pagesToWatermark.length) * 100;
            self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
            continue;
          }
        }

        page.drawText(watermarkText, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(color.r, color.g, color.b),
          opacity,
          rotate: degrees(angle),
        });

        // Report progress
        const progress = ((i + 1) / pagesToWatermark.length) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // Save the watermarked PDF
      const watermarkedPdfBytes = await pdfDoc.save();
      return new Blob([watermarkedPdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
    } catch (error) {
      console.error('Watermark error:', error);
      throw error;
    }
  },

  readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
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
