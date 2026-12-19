import * as pdfjs from 'pdfjs-dist';

// Use local pdf.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'convert' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    format: 'png' | 'jpeg';
    scale: number;
    quality?: number;
    pages: number[];
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress' | 'single';
  data?: Blob | ArrayBuffer;
  progress?: number;
  pageNumber?: number;
  error?: string;
}

// Worker implementation
const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<any> {
    switch (type) {
      case 'convert':
        return this.convertToImages(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async convertToImages(data?: {
    file: File;
    format: 'png' | 'jpeg';
    scale: number;
    quality?: number;
    pages: number[];
  }): Promise<Blob | ArrayBuffer[]> {
    if (!data) throw new Error('No convert data provided');

    const { file, format, scale, quality, pages } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    try {
      const arrayBuffer = await this.readFileAsArrayBuffer(file);
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      const totalPages = pdf.numPages;
      const targetPages = pages.length > 0 ? pages : Array.from({ length: totalPages }, (_, i) => i + 1);

      const blobs: Blob[] = [];

      for (let i = 0; i < targetPages.length; i++) {
        const pageNum = targetPages[i];

        // Report progress
        const progress = ((i + 1) / targetPages.length) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);

        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale });

        const canvas = new OffscreenCanvas(viewport.width, viewport.height);
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          throw new Error('Could not get canvas context');
        }

        const renderParams = {
          canvasContext: ctx as unknown as CanvasRenderingContext2D,
          viewport,
        };

        await page.render(renderParams).promise;

        // Convert canvas to blob
        const blob = await this.canvasToBlob(canvas, format, quality);
        blobs.push(blob);
      }

      // If single page requested, return the blob directly
      if (targetPages.length === 1) {
        return blobs[0];
      }

      // Multiple pages - bundle into a zip
      if (blobs.length > 1) {
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();

        const baseName = file.name.replace(/\.pdf$/i, '');

        targetPages.forEach((pageNum, idx) => {
          const ext = format === 'png' ? 'png' : 'jpg';
          zip.file(`${baseName}-page-${pageNum}.${ext}`, blobs[idx]);
        });

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        return zipBlob;
      }

      return blobs[0];
    } catch (error) {
      console.error('Convert error:', error);
      throw error;
    }
  },

  async canvasToBlob(
    canvas: OffscreenCanvas,
    format: 'png' | 'jpeg',
    quality?: number
  ): Promise<Blob> {
    if (format === 'png') {
      return canvas.convertToBlob({ type: 'image/png' });
    } else {
      const q = quality ?? 0.92;
      return canvas.convertToBlob({ type: 'image/jpeg', quality: q });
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
