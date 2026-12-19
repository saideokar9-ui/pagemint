import { PDFDocument } from 'pdf-lib';

type MergeInput = File | Blob | { file?: File | Blob; name?: string; size?: number };

interface WorkerMessage {
  type: 'merge' | 'cancel' | 'worker_ready';
  data?: {
    files: MergeInput[];
    order?: number[];
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress' | 'cancelled' | 'worker_ready';
  data?: Blob;
  progress?: number;
  error?: string;
}

function unwrapFile(item: MergeInput): File | Blob | null {
  if (!item) return null;
  if (typeof (item as Blob).arrayBuffer === 'function') {
    return item as Blob;
  }
  if ('file' in item && item.file && typeof item.file.arrayBuffer === 'function') {
    return item.file;
  }
  return null;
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

  async mergePDFs(data?: { files: MergeInput[]; order?: number[] }): Promise<Blob> {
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
      const rawItem = files[i];
      const file = unwrapFile(rawItem);

      if (!file || file.size === 0) {
        const label =
          rawItem && 'name' in rawItem && rawItem.name ? rawItem.name : String(i + 1);
        throw new Error(`File "${label}" is empty or invalid.`);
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

    const mergedPdfBytes = await mergedPdf.save({ useObjectStreams: false });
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
