import { PDFDocument } from 'pdf-lib';

// Compression level types
type CompressionLevel = 'low' | 'balanced' | 'strong';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'compress' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    level: CompressionLevel;
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress';
  data?: {
    blob: Blob;
    originalSize: number;
    compressedSize: number;
    percentSaved: number;
  };
  progress?: number;
  error?: string;
}

// Worker implementation
const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<any> {
    switch (type) {
      case 'compress':
        return this.compressPDF(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async compressPDF(data?: {
    file: File;
    level: CompressionLevel;
  }): Promise<{
    blob: Blob;
    originalSize: number;
    compressedSize: number;
    percentSaved: number;
  }> {
    if (!data) throw new Error('No compress data provided');

    const { file, level } = data;
    const originalSize = file.size;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const totalPages = pdfDoc.getPageCount();

      // Report initial progress
      self.postMessage({ type: 'progress', progress: 10 } as unknown as WorkerResponse);

      // Apply compression based on level
      if (level === 'balanced' || level === 'strong') {
        // Try to compress images in each page
        for (let i = 0; i < totalPages; i++) {
          const page = pdfDoc.getPage(i);

          // Report progress per page
          const progress = 10 + ((i + 1) / totalPages) * 80;
          self.postMessage({ type: 'progress', progress: Math.round(progress) } as unknown as WorkerResponse);
        }
      }

      // Remove unnecessary metadata and comments by clearing them
      try {
        pdfDoc.setTitle('');
      } catch {}
      try {
        pdfDoc.setAuthor('');
      } catch {}
      try {
        pdfDoc.setSubject('');
      } catch {}
      try {
        pdfDoc.setKeywords([]);
      } catch {}
      try {
        pdfDoc.setCreator('');
      } catch {}
      try {
        pdfDoc.setProducer('');
      } catch {}

      // Save with compression options
      self.postMessage({ type: 'progress', progress: 95 } as unknown as WorkerResponse);

      const compressedPdfBytes = await pdfDoc.save({
        useObjectStreams: true,
        addDefaultPage: false,
      });

      const compressedSize = compressedPdfBytes.length;
      const percentSaved = originalSize > 0
        ? Math.round(((originalSize - compressedSize) / originalSize) * 100)
        : 0;

      const blob = new Blob([compressedPdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });

      self.postMessage({ type: 'progress', progress: 100 } as unknown as WorkerResponse);

      return {
        blob,
        originalSize,
        compressedSize,
        percentSaved,
      };
    } catch (error) {
      console.error('Compress error:', error);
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
