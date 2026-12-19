import { PDFDocument } from 'pdf-lib';

type CompressionLevel = 'low' | 'balanced' | 'strong';

interface WorkerMessage {
  type: 'compress' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    level: CompressionLevel;
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress' | 'cancelled' | 'worker_ready';
  data?: {
    blob: Blob;
    originalSize: number;
    compressedSize: number;
    percentSaved: number;
  };
  progress?: number;
  error?: string;
}

const worker = {
  async handleMessage({ type, data }: WorkerMessage) {
    switch (type) {
      case 'compress':
        return this.compressPDF(data);
      case 'cancel':
        this.cancelOperation();
        return;
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async compressPDF(data?: { file: File; level: CompressionLevel }) {
    if (!data) throw new Error('No compress data provided');

    const { file } = data;
    const originalSize = file.size;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    const pdfBytes = await file.arrayBuffer();
    self.postMessage({ type: 'progress', progress: 25 } as WorkerResponse);

    const baseDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    try {
      baseDoc.setTitle('');
      baseDoc.setAuthor('');
      baseDoc.setSubject('');
      baseDoc.setKeywords([]);
      baseDoc.setCreator('');
      baseDoc.setProducer('');
    } catch {}

    self.postMessage({ type: 'progress', progress: 75 } as WorkerResponse);

    const compressedBytes = await baseDoc.save({
      useObjectStreams: false,
      addDefaultPage: false,
    });

    const compressedSize = compressedBytes.length;
    const percentSaved =
      originalSize > 0
        ? Math.max(0, Math.round(((originalSize - compressedSize) / originalSize) * 100))
        : 0;

    self.postMessage({ type: 'progress', progress: 100 } as WorkerResponse);

    return {
      blob: new Blob([new Uint8Array(compressedBytes)], { type: 'application/pdf' }),
      originalSize,
      compressedSize,
      percentSaved,
    };
  },

  cancelOperation(): void {
    self.postMessage({ type: 'cancelled' } as WorkerResponse);
  },
};

self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  try {
    const result = await worker.handleMessage(event.data);
    if (result) {
      self.postMessage({ type: 'success', data: result } as WorkerResponse);
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';
    self.postMessage({ type: 'error', error: errorMessage } as WorkerResponse);
  }
};

self.postMessage({ type: 'worker_ready' } as WorkerResponse);
