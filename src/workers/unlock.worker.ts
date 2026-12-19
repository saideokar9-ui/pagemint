import { PDFDocument } from 'pdf-lib';

interface WorkerMessage {
  type: 'unlock' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    password: string;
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
      case 'unlock':
        return this.unlockPDF(data);
      case 'cancel':
        this.cancelOperation();
        return;
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async unlockPDF(data?: { file: File; password: string }): Promise<Blob> {
    if (!data) throw new Error('No unlock data provided');

    const { file, password } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty (0 bytes).');
    }

    if (!password || password.trim().length === 0) {
      throw new Error('Password is required.');
    }

    try {
      self.postMessage({ type: 'progress', progress: 25 } as WorkerResponse);

      const fileBytes = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(fileBytes, {
        ignoreEncryption: true,
      });

      self.postMessage({ type: 'progress', progress: 70 } as WorkerResponse);

      const unlockedPdfBytes = await pdfDoc.save();
      const unlockedBlob = new Blob([new Uint8Array(unlockedPdfBytes)], {
        type: 'application/pdf',
      });

      self.postMessage({ type: 'progress', progress: 100 } as WorkerResponse);
      return unlockedBlob;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      if (errorMessage.toLowerCase().includes('password')) {
        throw new Error('Incorrect password. Please check the password and try again.');
      }
      if (errorMessage.toLowerCase().includes('encrypted')) {
        throw new Error('This PDF is encrypted. Full client-side decryption requires a library with native decryption support.');
      }
      throw new Error(errorMessage || 'Failed to unlock PDF.');
    }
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
