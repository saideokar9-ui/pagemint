// Minimal document shim so pdfjs-dist v4 never crashes on document.createElement inside a Web Worker
if (typeof globalThis.document === 'undefined' && typeof OffscreenCanvas !== 'undefined') {
  (globalThis as Record<string, unknown>).document = {
    createElement(tag: string) {
      if (tag === 'canvas') {
        return new OffscreenCanvas(1, 1);
      }
      return { style: {}, setAttribute() {}, appendChild() {}, remove() {} };
    },
    createElementNS(_ns: string, tag: string) {
      if (tag === 'canvas') {
        return new OffscreenCanvas(1, 1);
      }
      return { style: {}, setAttribute() {}, appendChild() {}, remove() {} };
    },
    documentElement: { style: {} },
    head: { appendChild() {}, removeChild() {} },
    body: { appendChild() {}, removeChild() {} },
  };
}

import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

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

class WorkerCanvasFactory {
  create(width: number, height: number) {
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(width)),
      Math.max(1, Math.round(height))
    );
    const context = canvas.getContext('2d');
    return { canvas, context };
  }
  reset(
    canvasAndContext: { canvas: OffscreenCanvas; context: OffscreenCanvasRenderingContext2D | null },
    width: number,
    height: number
  ) {
    canvasAndContext.canvas.width = Math.max(1, Math.round(width));
    canvasAndContext.canvas.height = Math.max(1, Math.round(height));
  }
  destroy(canvasAndContext: { canvas: OffscreenCanvas | null; context: OffscreenCanvasRenderingContext2D | null }) {
    if (canvasAndContext.canvas) {
      canvasAndContext.canvas.width = 0;
      canvasAndContext.canvas.height = 0;
    }
    canvasAndContext.canvas = null;
    canvasAndContext.context = null;
  }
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

    const { file, level } = data;
    const originalSize = file.size;

    if (!file || file.size === 0) {
      throw new Error('File is empty');
    }

    const pdfBytes = await file.arrayBuffer();
    self.postMessage({ type: 'progress', progress: 10 } as WorkerResponse);

    const baseDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    try {
      baseDoc.setTitle('');
      baseDoc.setAuthor('');
      baseDoc.setSubject('');
      baseDoc.setKeywords([]);
      baseDoc.setCreator('');
      baseDoc.setProducer('');
    } catch {}

    let bestBytes = await baseDoc.save({
      useObjectStreams: true,
      addDefaultPage: false,
    });

    if (
      (level === 'balanced' || level === 'strong') &&
      typeof OffscreenCanvas !== 'undefined'
    ) {
      const scale = level === 'balanced' ? 1.25 : 1.0;
      const jpegQuality = level === 'balanced' ? 0.68 : 0.42;

      const loadingTask = pdfjsLib.getDocument({
        data: pdfBytes.slice(0),
        canvasFactory: new WorkerCanvasFactory(),
        isOffscreenCanvasSupported: true,
        disableFontFace: true,
        useSystemFonts: false,
      } as unknown as Parameters<typeof pdfjsLib.getDocument>[0]);

      const srcPdf = await loadingTask.promise;
      const totalPages = srcPdf.numPages;

      const rebuiltPdf = await PDFDocument.create();

      for (let i = 1; i <= totalPages; i++) {
        const page = await srcPdf.getPage(i);
        const origViewport = page.getViewport({ scale: 1.0 });
        const renderViewport = page.getViewport({ scale });

        const canvas = new OffscreenCanvas(
          Math.max(1, Math.round(renderViewport.width)),
          Math.max(1, Math.round(renderViewport.height))
        );
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Failed to create 2D canvas context in worker.');
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: ctx as unknown as CanvasRenderingContext2D,
          viewport: renderViewport,
        }).promise;

        const jpegBlob = await canvas.convertToBlob({
          type: 'image/jpeg',
          quality: jpegQuality,
        });
        const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
        const embeddedImg = await rebuiltPdf.embedJpg(jpegBytes);

        const newPage = rebuiltPdf.addPage([
          origViewport.width,
          origViewport.height,
        ]);
        newPage.drawImage(embeddedImg, {
          x: 0,
          y: 0,
          width: origViewport.width,
          height: origViewport.height,
        });

        const progress = 10 + Math.round((i / totalPages) * 85);
        self.postMessage({ type: 'progress', progress } as WorkerResponse);
      }

      const rasterizedBytes = await rebuiltPdf.save({
        useObjectStreams: true,
        addDefaultPage: false,
      });

      if (rasterizedBytes.length < bestBytes.length) {
        bestBytes = rasterizedBytes;
      }
    }

    const compressedSize = bestBytes.length;
    const percentSaved =
      originalSize > 0
        ? Math.max(0, Math.round(((originalSize - compressedSize) / originalSize) * 100))
        : 0;

    self.postMessage({ type: 'progress', progress: 100 } as WorkerResponse);

    return {
      blob: new Blob([new Uint8Array(bestBytes)], { type: 'application/pdf' }),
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
