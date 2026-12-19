import { PDFDocument } from 'pdf-lib';

interface WorkerMessage {
  type: 'merge' | 'cancel' | 'worker_ready';
  data?: {
    files: File[];
    order: number[];
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress' | 'cancelled' | 'worker_ready';
  data?: Blob;
  progress?: number;
  error?: string;
}

const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<Blob | void> {
    switch (type) {
      case 'merge':
        return this.mergePDFs(data);
      case 'cancel':
        this.cancelOperation();
        return;
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async mergePDFs(data?: { files: File[]; order: number[] }): Promise<Blob> {
    if (!data || !data.files || data.files.length === 0) {
      throw new Error('No PDF files provided to merge.');
    }

    const { files } = data;
    const order =
      data.order && data.order.length > 0
        ? data.order
        : files.map((_, idx) => idx);

    const mergedPdf = await PDFDocument.create();
    let processedFiles = 0;

    for (const i of order) {
      const file = files[i];
      if (!file || file.size === 0) {
        throw new Error(`File "${file?.name || i}" is empty.`);
      }

      const pdfBytes = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(pdfBytes, {
        ignoreEncryption: true,
      });

      const pageIndices = pdfDoc.getPageIndices();
      const copiedPages = await mergedPdf.copyPages(pdfDoc, pageIndices);
      for (const page of copiedPages) {
        mergedPdf.addPage(page);
      }

      processedFiles++;
      const progress = Math.round((processedFiles / order.length) * 95);
      self.postMessage({ type: 'progress', progress } as WorkerResponse);
    }

    const mergedPdfBytes = await mergedPdf.save({ useObjectStreams: true });
    self.postMessage({ type: 'progress', progress: 100 } as WorkerResponse);

    return new Blob([new Uint8Array(mergedPdfBytes)], {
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
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    self.postMessage({ type: 'error', error: errorMessage } as WorkerResponse);
  }
};

self.postMessage({ type: 'worker_ready' } as WorkerResponse);
