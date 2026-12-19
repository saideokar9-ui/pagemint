import { PDFDocument } from 'pdf-lib';

interface WorkerMessage {
  type: 'crop' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    margins: { top: number; bottom: number; left: number; right: number };
    pageRanges: string[];
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress' | 'cancelled' | 'worker_ready';
  data?: Blob;
  progress?: number;
  error?: string;
}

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

const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<Blob | void> {
    switch (type) {
      case 'crop':
        return this.cropPDF(data);
      case 'cancel':
        this.cancelOperation();
        return;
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

    const pdfBytes = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const totalPages = pdfDoc.getPageCount();

    const pagesToCrop = parsePageRanges(pageRanges, totalPages);
    if (pagesToCrop.length === 0) {
      throw new Error('No pages selected for cropping');
    }

    const left = Math.max(0, Number(margins.left) || 0);
    const right = Math.max(0, Number(margins.right) || 0);
    const top = Math.max(0, Number(margins.top) || 0);
    const bottom = Math.max(0, Number(margins.bottom) || 0);

    for (let i = 0; i < pagesToCrop.length; i++) {
      const pageIndex = pagesToCrop[i];
      const page = pdfDoc.getPage(pageIndex);

      const mediaBox = page.getMediaBox();
      const newWidth = mediaBox.width - left - right;
      const newHeight = mediaBox.height - top - bottom;

      if (newWidth <= 0 || newHeight <= 0) {
        throw new Error(
          `Crop on page ${pageIndex + 1} leaves no visible area. Adjust margins.`
        );
      }

      const x = mediaBox.x + left;
      const y = mediaBox.y + bottom;

      // Update CropBox relative to existing MediaBox so viewers like Edge open it cleanly
      page.setCropBox(x, y, newWidth, newHeight);

      const progress = Math.round(((i + 1) / pagesToCrop.length) * 100);
      self.postMessage({ type: 'progress', progress } as WorkerResponse);
    }

    const croppedPdfBytes = await pdfDoc.save({ useObjectStreams: false });
    return new Blob([new Uint8Array(croppedPdfBytes)], {
      type: 'application/pdf',
    });
  },

  cancelOperation(): void {
    self.postMessage({ type: 'cancelled' } as WorkerResponse);
  },
};

self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  try {
    const result = await worker.handleMessage(event.data);
    if (result instanceof Blob) {
      self.postMessage({ type: 'success', data: result } as WorkerResponse);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    self.postMessage({ type: 'error', error: errorMessage } as WorkerResponse);
  }
};

self.postMessage({ type: 'worker_ready' } as WorkerResponse);
