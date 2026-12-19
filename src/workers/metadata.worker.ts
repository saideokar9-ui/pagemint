import { PDFDocument } from 'pdf-lib';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'read' | 'update' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    metadata?: {
      title?: string;
      author?: string;
      subject?: string;
      keywords?: string; // comma separated
      creator?: string;
      producer?: string;
    };
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress' | 'metadata';
  data?: Blob | {
    title: string;
    author: string;
    subject: string;
    keywords: string;
    creator: string;
    producer: string;
    creationDate: string;
    modificationDate: string;
    pageCount: number;
  };
  progress?: number;
  error?: string;
}

// Worker implementation
const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<any> {
    switch (type) {
      case 'read':
        return this.readMetadata(data?.file);
      case 'update':
        return this.updateMetadata(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async readMetadata(file?: File): Promise<void> {
    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });

      const metadata = {
        title: pdfDoc.getTitle() || '',
        author: pdfDoc.getAuthor() || '',
        subject: pdfDoc.getSubject() || '',
        keywords: pdfDoc.getKeywords() || '',
        creator: pdfDoc.getCreator() || '',
        producer: pdfDoc.getProducer() || '',
        creationDate: pdfDoc.getCreationDate()?.toISOString() || '',
        modificationDate: pdfDoc.getModificationDate()?.toISOString() || '',
        pageCount: pdfDoc.getPageCount(),
      };

      self.postMessage({ type: 'metadata', data: metadata } as unknown as WorkerResponse);
    } catch (error) {
      console.error('Read metadata error:', error);
      throw error;
    }
  },

  async updateMetadata(data?: {
    file: File;
    metadata?: {
      title?: string;
      author?: string;
      subject?: string;
      keywords?: string;
      creator?: string;
      producer?: string;
    };
  }): Promise<Blob> {
    if (!data || !data.file) throw new Error('No file provided');

    const { file, metadata } = data;

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });

      self.postMessage({ type: 'progress', progress: 50 } as unknown as WorkerResponse);

      if (metadata) {
        // Use empty strings to clear if values are not provided or are explicitly empty
        pdfDoc.setTitle(metadata.title || '');
        pdfDoc.setAuthor(metadata.author || '');
        pdfDoc.setSubject(metadata.subject || '');
        pdfDoc.setKeywords(metadata.keywords ? metadata.keywords.split(',').map(k => k.trim()) : []);
        pdfDoc.setCreator(metadata.creator || '');
        pdfDoc.setProducer(metadata.producer || '');
      } else {
        // Clear all
        pdfDoc.setTitle('');
        pdfDoc.setAuthor('');
        pdfDoc.setSubject('');
        pdfDoc.setKeywords([]);
        pdfDoc.setCreator('');
        pdfDoc.setProducer('');
      }

      self.postMessage({ type: 'progress', progress: 90 } as unknown as WorkerResponse);

      const pdfResultBytes = await pdfDoc.save();
      const blob = new Blob([pdfResultBytes as unknown as BlobPart], {
        type: 'application/pdf',
      });

      self.postMessage({ type: 'progress', progress: 100 } as unknown as WorkerResponse);

      return blob;
    } catch (error) {
      console.error('Update metadata error:', error);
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
    if (result instanceof Blob) {
      self.postMessage({ type: 'success', data: result } as unknown as WorkerResponse);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    self.postMessage({ type: 'error', error: errorMessage } as unknown as WorkerResponse);
  }
};

// Notify main thread that worker is ready
self.postMessage({ type: 'worker_ready' } as unknown as WorkerResponse);
