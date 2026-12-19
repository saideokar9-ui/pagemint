import { PDFDocument } from 'pdf-lib';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'merge' | 'cancel' | 'worker_ready';
  data?: {
    files: File[];
    order: number[];
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress';
  data?: Blob;
  progress?: number;
  error?: string;
}

// Worker implementation
const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<any> {
    switch (type) {
      case 'merge':
        return this.mergePDFs(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async mergePDFs(data?: { files: File[]; order: number[] }): Promise<Blob> {
    if (!data) throw new Error('No merge data provided');
    const { files, order } = data;
    const mergedPdf = await PDFDocument.create();
    let processedFiles = 0;

    try {
      for (const i of order) {
        if (processedFiles >= files.length) break;

        const file = files[i];

        // Check for invalid/corrupted files
        if (!file || file.size === 0) {
          throw new Error(`File at position ${i} is empty`);
        }

        const pdfBytes = await this.readFileAsArrayBuffer(file);
        const pdfDoc = await PDFDocument.load(pdfBytes);

        // Copy pages from the source document
        for (let j = 0; j < pdfDoc.getPageCount(); j++) {
          const [copiedPage] = await mergedPdf.copyPages(pdfDoc, [j]);
          mergedPdf.addPage(copiedPage);
        }

        processedFiles++;
        const progress = (processedFiles / order.length) * 100;

        // Report progress via postMessage
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // Generate the merged PDF
      const mergedPdfBytes = await mergedPdf.save();
      return new Blob([mergedPdfBytes as unknown as BlobPart], { type: 'application/pdf' });
    } catch (error) {
      console.error('Merge error:', error);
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
