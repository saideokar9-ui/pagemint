import { PDFDocument } from 'pdf-lib';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'crop' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    margins: { top: number; bottom: number; left: number; right: number };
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
      case 'crop':
        return this.cropPDF(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async cropPDF(data?: {
    file: File;
    margins: { top: number; bottom: number; left: number; right: number };
    pageRanges: string[];
  }): Promise<Blob> {
    if (!data) throw new Error('No crop data provided');

    const { file, margins, pageRanges } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const totalPages = pdfDoc.getPageCount();

      const pagesToCrop = parsePageRanges(pageRanges, totalPages);

      if (pagesToCrop.length === 0) {
        throw new Error('No pages selected for cropping');
      }

      for (let i = 0; i < pagesToCrop.length; i++) {
        const pageIndex = pagesToCrop[i];
        const page = pdfDoc.getPage(pageIndex);
        const { width, height } = page.getSize();

        // Validate crop does not exceed page dimensions
        const newWidth = width - margins.left - margins.right;
        const newHeight = height - margins.top - margins.bottom;

        if (newWidth <= 0 || newHeight <= 0) {
          throw new Error(`Crop on page ${pageIndex + 1} leaves no visible area. Adjust margins.`);
        }

        // Set crop box (and media box) to the cropped region
        const x = margins.left;
        const y = margins.bottom;
        const cropWidth = newWidth;
        const cropHeight = newHeight;

        page.setCropBox(x, y, cropWidth, cropHeight);
        page.setMediaBox(x, y, cropWidth, cropHeight);

        // Report progress
        const progress = ((i + 1) / pagesToCrop.length) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // Save the cropped PDF
      const croppedPdfBytes = await pdfDoc.save();
      return new Blob([croppedPdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
    } catch (error) {
      console.error('Crop error:', error);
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
