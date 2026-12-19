import { PDFDocument, degrees } from 'pdf-lib';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'organize' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    pageOrder: number[]; // original page indices in final order (0-based)
    removedPages: Set<number>; // original page indices to exclude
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
      case 'organize':
        return this.organizePDF(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async organizePDF(data?: {
    file: File;
    pageOrder: number[];
    removedPages: Set<number>;
    rotations: Record<number, number>;
  }): Promise<Blob> {
    if (!data) throw new Error('No organize data provided');

    const { file, pageOrder, removedPages, rotations } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    if (pageOrder.length === 0) {
      throw new Error('No pages remaining to organize');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const totalPages = pdfDoc.getPageCount();

      // Build the final page list: only pages not removed, in the specified order
      const finalPageIndices: number[] = [];
      for (const idx of pageOrder) {
        if (!removedPages.has(idx) && idx >= 0 && idx < totalPages) {
          finalPageIndices.push(idx);
        }
      }

      if (finalPageIndices.length === 0) {
        throw new Error('No pages remaining after removing pages');
      }

      // Create a new PDF with only the selected pages in the specified order
      const newPdf = await PDFDocument.create();

      for (let i = 0; i < finalPageIndices.length; i++) {
        const originalIndex = finalPageIndices[i];
        const [copiedPage] = await newPdf.copyPages(pdfDoc, [originalIndex]);

        // Apply rotation if any
        const rotation = rotations[originalIndex] || 0;
        if (rotation !== 0) {
          copiedPage.setRotation(degrees(rotation));
        }

        newPdf.addPage(copiedPage);

        // Report progress
        const progress = ((i + 1) / finalPageIndices.length) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // Save the organized PDF
      const organizedPdfBytes = await newPdf.save();
      return new Blob([organizedPdfBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });
    } catch (error) {
      console.error('Organize error:', error);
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
