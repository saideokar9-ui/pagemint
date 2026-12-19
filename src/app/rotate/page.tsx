'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface PageThumbnail {
  pageNumber: number;
  preview: string;
  rotation: number; // 0, 90, 180, 270
}

export default function RotatePDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [pageThumbnails, setPageThumbnails] = useState<PageThumbnail[]>([]);
  const [isRotating, setIsRotating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloadReady, setDownloadReady] = useState(false);
  const [rotatedBlob, setRotatedBlob] = useState<Blob | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);

  // Initialize Web Worker for PDF rotation
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/rotate.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Rotate worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          handleRotateComplete(event.data.data as Blob);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Rotate failed');
          setIsRotating(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsRotating(false);
      };
    }

    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  useEffect(() => {
    return () => {
      pageThumbnails.forEach((t) => {
        try {
          URL.revokeObjectURL(t.preview);
        } catch (e) {
          // Data URLs can't be revoked, ignore
        }
      });
    };
  }, [pageThumbnails]);

  const generateThumbnail = async (file: File, pageNumber: number): Promise<string> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(pageNumber);

      const scale = 0.4;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      if (context) {
        await page.render({ canvasContext: context, viewport }).promise;
        return canvas.toDataURL();
      }
      return '';
    } catch (err) {
      console.error('Thumbnail generation failed', err);
      return '';
    }
  };

  const validateAndLoadFile = async (file: File): Promise<void> => {
    setError(null);

    if (file.size === 0) {
      setError('File is empty (0 bytes) and cannot be processed.');
      return;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const count = pdf.getPageCount();

      if (count === 0) {
        setError('The PDF contains no pages.');
        return;
      }

      setFile(file);
      setPageCount(count);
      setFileSize(file.size);
      setDownloadReady(false);
      setRotatedBlob(null);

      // Generate thumbnails for all pages
      const thumbnails = await Promise.all(
        Array.from({ length: count }, (_, i) =>
          generateThumbnail(file, i + 1).then((preview) => ({
            pageNumber: i + 1,
            preview,
            rotation: 0,
          }))
        )
      );
      setPageThumbnails(thumbnails);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '';
      if (errorMessage.includes('password') || errorMessage.includes('encrypted') || errorMessage.includes('decrypt')) {
        setError('This PDF is password-protected and cannot be processed.');
      } else {
        setError('The file is corrupted or not a valid PDF.');
      }
    }
  };

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndLoadFile(e.target.files[0]);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    const droppedFiles = Array.from(e.dataTransfer.files).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (droppedFiles.length > 0) {
      validateAndLoadFile(droppedFiles[0]);
    }
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const [isDragActive, setIsDragActive] = useState(false);

  // Rotation helpers
  const rotatePage = (pageNumber: number, delta: number) => {
    setPageThumbnails((prev) =>
      prev.map((t) =>
        t.pageNumber === pageNumber
          ? { ...t, rotation: (t.rotation + delta + 360) % 360 }
          : t
      )
    );
  };

  const resetPage = (pageNumber: number) => {
    setPageThumbnails((prev) =>
      prev.map((t) =>
        t.pageNumber === pageNumber ? { ...t, rotation: 0 } : t
      )
    );
  };

  const rotateAll = (delta: number) => {
    setPageThumbnails((prev) =>
      prev.map((t) => ({ ...t, rotation: (t.rotation + delta + 360) % 360 }))
    );
  };

  const resetAll = () => {
    setPageThumbnails((prev) => prev.map((t) => ({ ...t, rotation: 0 })));
  };

  const getRotationsMap = (): Record<number, number> => {
    const map: Record<number, number> = {};
    pageThumbnails.forEach((t) => {
      if (t.rotation !== 0) {
        map[t.pageNumber - 1] = t.rotation;
      }
    });
    return map;
  };

  const hasAnyRotation = () => {
    return pageThumbnails.some((t) => t.rotation !== 0);
  };

  const handleRotate = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    if (!hasAnyRotation()) {
      setError('No pages have been rotated. Select a rotation before downloading.');
      return;
    }

    setError(null);
    setIsRotating(true);
    setProgress(0);
    setDownloadReady(false);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      const rotations = getRotationsMap();

      workerRef.current.postMessage({
        type: 'rotate',
        data: {
          file,
          rotations,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during rotation.');
      setIsRotating(false);
    }
  };

  const handleRotateComplete = (blob: Blob) => {
    setRotatedBlob(blob);
    setIsRotating(false);
    setDownloadReady(true);
  };

  const handleDownload = () => {
    if (!rotatedBlob || !file) return;

    const url = URL.createObjectURL(rotatedBlob);
    const a = document.createElement('a');
    a.href = url;
    const baseName = file.name.replace(/\.pdf$/i, '');
    a.download = `${baseName}-rotated.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setFileSize(0);
    setPageThumbnails([]);
    setError(null);
    setDownloadReady(false);
    setRotatedBlob(null);
    setProgress(0);
    setIsRotating(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">Rotate PDF</h1>

      {/* Upload Dropzone */}
      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors
          ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={handleFileSelect}
        />
        <div className="text-gray-600">
          <p className="text-lg font-medium">Drag & drop a PDF here</p>
          <p className="text-sm">or click to browse files</p>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg border border-red-200">
          {error}
        </div>
      )}

      {file && (
        <div className="mt-12">
          {/* File Info */}
          <div className="mb-6 p-4 bg-white border rounded-xl shadow-sm flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">{file.name}</p>
              <p className="text-sm text-gray-500">
                {pageCount} page{pageCount !== 1 ? 's' : ''} • {formatSize(fileSize)}
              </p>
            </div>
            <button
              onClick={handleReset}
              className="text-red-500 hover:text-red-700 text-sm font-medium"
            >
              Change file
            </button>
          </div>

          {/* Bulk Rotation Toolbar */}
          <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="flex flex-wrap justify-between items-center gap-4">
              <div className="flex gap-2">
                <button
                  onClick={() => rotateAll(-90)}
                  disabled={isRotating}
                  className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 disabled:opacity-50 transition-colors"
                >
                  ↺ Rotate All Left
                </button>
                <button
                  onClick={() => rotateAll(90)}
                  disabled={isRotating}
                  className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 disabled:opacity-50 transition-colors"
                >
                  Rotate All Right ↻
                </button>
                <button
                  onClick={resetAll}
                  disabled={isRotating || !hasAnyRotation()}
                  className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 disabled:opacity-50 transition-colors"
                >
                  Reset All
                </button>
              </div>
              <div className="text-sm text-gray-600">
                {hasAnyRotation() ? 'Pages rotated' : 'No rotations applied'}
              </div>
            </div>
          </div>

          {/* Page Grid */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4">Pages</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
              {pageThumbnails.map((thumb) => (
                <div key={thumb.pageNumber} className="flex flex-col items-center">
                  <div
                    className="relative w-40 h-52 rounded-lg border border-gray-300 overflow-hidden flex-shrink-0 bg-gray-100 group"
                    style={{ transform: `rotate(${thumb.rotation}deg)` }}
                  >
                    {thumb.preview ? (
                      <img
                        src={thumb.preview}
                        alt={`Page ${thumb.pageNumber}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                        PDF
                      </div>
                    )}
                    <div className="absolute top-2 left-2 bg-black bg-opacity-60 text-white text-xs px-2 py-0.5 rounded">
                      {thumb.pageNumber}
                    </div>
                    {thumb.rotation !== 0 && (
                      <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded">
                        {thumb.rotation}°
                      </div>
                    )}
                  </div>

                  <div className="flex gap-1 mt-2">
                    <button
                      onClick={() => rotatePage(thumb.pageNumber, -90)}
                      disabled={isRotating}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Rotate Left 90°"
                    >
                      ↺
                    </button>
                    <button
                      onClick={() => rotatePage(thumb.pageNumber, 90)}
                      disabled={isRotating}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Rotate Right 90°"
                    >
                      ↻
                    </button>
                    <button
                      onClick={() => resetPage(thumb.pageNumber)}
                      disabled={isRotating || thumb.rotation === 0}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Reset"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Download Button */}
          <button
            onClick={handleRotate}
            disabled={isRotating || !hasAnyRotation()}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isRotating
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : !hasAnyRotation()
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isRotating ? `Rotating (${progress}%)` : 'Download Rotated PDF'}
          </button>
        </div>
      )}

      {downloadReady && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <p className="text-green-800 font-medium mb-2">Rotation Complete!</p>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download Rotated PDF
          </button>
        </div>
      )}
    </div>
  );
}
