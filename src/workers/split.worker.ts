import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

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
  type: 'success' | 'error' | 'progress' | 'cancelled' | 'worker_ready';
  data?: Blob[];
  progress?: number;
  error?: string;
}

const worker = {
  async handleMessage({ type, data }: WorkerMessage): Promise<Blob[] | void> {
    switch (type) {
      case 'split':
        return this.splitPDF(data);
      case 'cancel':
        this.cancelOperation();
        return;
      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  },

  async splitPDF(data?: {
    file: File;
    mode: 'ranges' | 'all-pages' | 'toggle';
    pageRanges?: string[];
    selectedPages?: number[];
  }): Promise<Blob[]> {
    if (!data) throw new Error('No split data provided');

    const { file, mode, pageRanges, selectedPages } = data;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    const pdfBytes = await file.arrayBuffer();
    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const totalPages = pdfDoc.getPageCount();

    let pagesToExtract: number[];

    switch (mode) {
      case 'all-pages':
        pagesToExtract = Array.from({ length: totalPages }, (_, i) => i);
        break;
      case 'ranges':
        pagesToExtract = this.parsePageRanges(pageRanges || [], totalPages);
        break;
      case 'toggle': {
        const unique = new Set<number>();
        for (const p of selectedPages || []) {
          if (p >= 1 && p <= totalPages) {
            unique.add(p - 1);
          }
        }
        pagesToExtract = Array.from(unique).sort((a, b) => a - b);
        break;
      }
      default:
        throw new Error(`Unknown split mode: ${mode}`);
    }

    if (pagesToExtract.length === 0) {
      throw new Error('No valid pages selected for splitting');
    }

    if (mode === 'ranges') {
      const mergedPdf = await PDFDocument.create();
      const copiedPages = await mergedPdf.copyPages(pdfDoc, pagesToExtract);
      for (const page of copiedPages) {
        mergedPdf.addPage(page);
      }
      const mergedBytes = await mergedPdf.save({ useObjectStreams: false });
      self.postMessage({ type: 'progress', progress: 100 } as WorkerResponse);
      return [new Blob([new Uint8Array(mergedBytes)], { type: 'application/pdf' })];
    }

    const blobs: Blob[] = [];
    for (let i = 0; i < pagesToExtract.length; i++) {
      const pageIndex = pagesToExtract[i];
      const singlePagePdf = await PDFDocument.create();
      const [copiedPage] = await singlePagePdf.copyPages(pdfDoc, [pageIndex]);
      singlePagePdf.addPage(copiedPage);

      const singlePageBytes = await singlePagePdf.save({ useObjectStreams: false });
      blobs.push(
        new Blob([new Uint8Array(singlePageBytes)], { type: 'application/pdf' })
      );

      const progress = Math.round(((i + 1) / pagesToExtract.length) * 100);
      self.postMessage({ type: 'progress', progress } as WorkerResponse);
    }

    if (mode === 'all-pages' && blobs.length > 1) {
      const zip = new JSZip();
      const fileName = file.name.replace(/\.pdf$/i, '');
      blobs.forEach((blob, index) => {
        zip.file(`${fileName}-page-${index + 1}.pdf`, blob);
      });
      const zipContent = await zip.generateAsync({ type: 'uint8array' });
      return [new Blob([new Uint8Array(zipContent)], { type: 'application/zip' })];
    }

    return blobs;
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
          throw new Error(`Page range "${trimmed}" is out of bounds (1-${totalPages})`);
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
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    self.postMessage({ type: 'error', error: errorMessage } as WorkerResponse);
  }
};

self.postMessage({ type: 'worker_ready' } as WorkerResponse);
