import { PDFDocument, degrees, rgb } from 'pdf-lib';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'pageNumbers' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    position: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
    format: '1' | 'page-1' | 'page-1-of-n';
    startingNumber: number;
    fontSize: number;
    color: { r: number; g: number; b: number };
    margin: number;
    pageRanges: string[]; // e.g. ['2-10']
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
      case 'pageNumbers':
        return this.addPageNumbers(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async addPageNumbers(data?: {
    file: File;
    position: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
    format: '1' | 'page-1' | 'page-1-of-n';
    startingNumber: number;
    fontSize: number;
    color: { r: number; g: number; b: number };
    margin: number;
    pageRanges: string[];
  }): Promise<Blob> {
    if (!data) throw new Error('No page numbers data provided');

    const { file, position, format, startingNumber, fontSize, color, margin, pageRanges } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    if (!Number.isInteger(startingNumber) || startingNumber < 0) {
      throw new Error('Starting number must be a non-negative integer');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const totalPages = pdfDoc.getPageCount();

      const pagesToNumber = parsePageRanges(pageRanges, totalPages);

      if (pagesToNumber.length === 0) {
        throw new Error('No pages selected for numbering');
      }

      // Load standard Helvetica font
      const font = await pdfDoc.embedFont('Helvetica');

      for (let i = 0; i < pagesToNumber.length; i++) {
        const pageIndex = pagesToNumber[i];
        const page = pdfDoc.getPage(pageIndex);
        const { width, height } = page.getSize();

        // Calculate page number text (1-based page number)
        const pageNumber = pageIndex + 1;
        let numberText: string;

        if (format === '1') {
          numberText = String(pageNumber);
        } else if (format === 'page-1') {
          numberText = `Page ${pageNumber}`;
        } else {
          numberText = `Page ${pageNumber} of ${totalPages}`;
        }

        // Calculate text dimensions
        const textWidth = font.widthOfTextAtSize(numberText, fontSize);

        // Calculate x position based on alignment and page width
        let x: number;
        switch (position) {
          case 'top-left':
            x = margin;
            break;
          case 'top-center':
          case 'bottom-center':
            x = (width - textWidth) / 2;
            break;
          case 'top-right':
          case 'bottom-right':
            x = width - margin - textWidth;
            break;
          default:
            x = margin;
        }

        // Calculate y position
        let y: number;
        const verticalMargin = margin;
        const textHeight = fontSize;

        if (position.startsWith('top')) {
          y = height - margin - textHeight;
        } else {
          y = margin;
        }

        page.drawText(numberText, {
          x,
          y,
          size: fontSize,
          font,
          color: rgb(color.r, color.g, color.b),
        });

        // Report progress
        const progress = ((i + 1) / pagesToNumber.length) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // Save the PDF with page numbers
      const numberedPdfBytes = await pdfDoc.save();
      return new Blob([numberedPdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
    } catch (error) {
      console.error('Page numbers error:', error);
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
