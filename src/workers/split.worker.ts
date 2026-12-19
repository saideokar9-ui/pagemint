import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

// Define message types for communication between main thread and worker
interface WorkerMessage {
  type: 'split' | 'cancel' | 'worker_ready';
  data?: {
    file: File;
    mode: 'ranges' | 'all-pages' | 'toggle';
    pageRanges?: string[];
    selectedPages?: number[];
  };
}

interface WorkerResponse {
  type: 'success' | 'error' | 'progress';
  data?: Blob | Blob[];
  progress?: number;
  error?: string;
}

// Worker implementation
const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<any> {
    switch (type) {
      case 'split':
        return this.splitPDF(data);
      case 'cancel':
        return this.cancelOperation();
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async splitPDF(data?: {
    file: File;
    mode: 'ranges' | 'all-pages' | 'toggle';
    pageRanges?: string[];
    selectedPages?: number[];
  }): Promise<Blob | Blob[]> {
    if (!data) throw new Error('No split data provided');

    const { file, mode, pageRanges, selectedPages } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    try {
      const pdfBytes = await this.readFileAsArrayBuffer(file);
      const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
      const totalPages = pdfDoc.getPageCount();

      // Determine which pages to extract based on mode
      let pagesToExtract: number[];

      switch (mode) {
        case 'all-pages':
          pagesToExtract = Array.from({ length: totalPages }, (_, i) => i);
          break;
        case 'ranges':
          pagesToExtract = this.parsePageRanges(pageRanges || [], totalPages);
          break;
        case 'toggle':
          pagesToExtract = (selectedPages || []).filter(
            (p) => p >= 0 && p < totalPages
          );
          break;
        default:
          throw new Error(`Unknown split mode: ${mode}`);
      }

      if (pagesToExtract.length === 0) {
        throw new Error('No pages selected for splitting');
      }

      const modePages =
        mode === 'all-pages' || mode === 'toggle'
          ? pagesToExtract
          : pagesToExtract;

      // Generate individual PDFs for each page
      const blobs: Blob[] = [];

      for (let i = 0; i < modePages.length; i++) {
        const pageIndex = modePages[i];
        const singlePagePdf = await PDFDocument.create();
        const [copiedPage] = await singlePagePdf.copyPages(pdfDoc, [pageIndex]);
        singlePagePdf.addPage(copiedPage);

        const singlePageBytes = await singlePagePdf.save();
        blobs.push(
          new Blob([singlePageBytes as unknown as BlobPart], {
            type: 'application/pdf',
          })
        );

        // Report progress
        const progress = ((i + 1) / modePages.length) * 100;
        self.postMessage({ type: 'progress', progress } as unknown as WorkerResponse);
      }

      // If multiple pages and mode is ranges, merge into one PDF
      if (mode === 'ranges' && blobs.length > 1) {
        const mergedPdf = await PDFDocument.create();
        for (const blob of blobs) {
          const arrayBuffer = await this.blobToArrayBuffer(blob);
          const pagePdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
          for (let j = 0; j < pagePdf.getPageCount(); j++) {
            const [copiedPage] = await mergedPdf.copyPages(pagePdf, [j]);
            mergedPdf.addPage(copiedPage);
          }
        }
        const mergedBytes = await mergedPdf.save();
        return [new Blob([mergedBytes as unknown as BlobPart], { type: 'application/pdf' })];
      }

      // If all-pages mode, zip them together
      if (mode === 'all-pages' && blobs.length > 1) {
        const zip = new JSZip();
        const fileName = file.name.replace(/\.pdf$/i, '');
        blobs.forEach((blob, index) => {
          zip.file(`${fileName}-page-${index + 1}.pdf`, blob);
        });
        const zipContent = await zip.generateAsync({ type: 'uint8array' });
        return [new Blob([zipContent as unknown as BlobPart], { type: 'application/zip' })];
      }

      return blobs;
    } catch (error) {
      console.error('Split error:', error);
      throw error;
    }
  },

  parsePageRanges(ranges: string[], totalPages: number): number[] {
    const pages: Set<number> = new Set();

    for (const range of ranges) {
      const trimmed = range.trim();
      if (!trimmed) continue;

      if (trimmed.includes('-')) {
        const parts = trimmed.split('-');
        if (parts.length !== 2) {
          throw new Error(`Invalid page range: "${trimmed}"`);
        }
        const start = parseInt(parts[0], 10);
        const end = parseInt(parts[1], 10);

        if (isNaN(start) || isNaN(end)) {
          throw new Error(`Invalid page range: "${trimmed}"`);
        }
        if (start < 1 || end > totalPages || start > end) {
          throw new Error(
            `Page range "${trimmed}" is out of bounds (1-${totalPages})`
          );
        }

        for (let p = start - 1; p <= end - 1; p++) {
          pages.add(p);
        }
      } else {
        const page = parseInt(trimmed, 10);
        if (isNaN(page)) {
          throw new Error(`Invalid page number: "${trimmed}"`);
        }
        if (page < 1 || page > totalPages) {
          throw new Error(`Page ${page} is out of bounds (1-${totalPages})`);
        }
        pages.add(page - 1);
      }
    }

    return Array.from(pages).sort((a, b) => a - b);
  },

  readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  },

  blobToArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = reject;
      reader.readAsArrayBuffer(blob);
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
