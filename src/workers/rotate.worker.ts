import { PDFDocument, degrees } from 'pdf-lib';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'rotate' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    rotations: Record<number, number>; // page index -> rotation degrees (0, 90, 180, 270)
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
      case 'rotate':
        return this.rotatePDF(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async rotatePDF(data?: {
    file: File;
    rotations: Record<number, number>;
  }): Promise<Blob> {
    if (!data) throw new Error('No rotate data provided');

    const { file, rotations } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const totalPages = pdfDoc.getPageCount();

      // Apply rotations to each page
      for (let i = 0; i < totalPages; i++) {
        const page = pdfDoc.getPage(i);
        const rotation = rotations[i] || 0;

        if (rotation !== 0) {
          page.setRotation(degrees(rotation));
        }

        // Report progress per page
        const progress = ((i + 1) / totalPages) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // Save the rotated PDF
      const rotatedPdfBytes = await pdfDoc.save();
      return new Blob([rotatedPdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
    } catch (error) {
      console.error('Rotate error:', error);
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
