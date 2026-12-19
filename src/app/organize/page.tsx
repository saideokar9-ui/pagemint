'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument, degrees } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface PageEntry {
  originalIndex: number; // 0-based index in original PDF
  displayOrder: number; // position in current display order
  preview: string;
  rotation: number; // 0, 90, 180, 270
  deleted: boolean;
}

export default function OrganizePDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [pages, setPages] = useState<PageEntry[]>([]);
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloadReady, setDownloadReady] = useState(false);
  const [organizedBlob, setOrganizedBlob] = useState<Blob | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const draggedPageRef = useRef<number | null>(null); // display index being dragged

  // Initialize Web Worker for PDF organizing
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/organize.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Organize worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          handleOrganizeComplete(event.data.data as Blob);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Organize failed');
          setIsOrganizing(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsOrganizing(false);
      };
    }

    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  useEffect(() => {
    return () => {
      pages.forEach((p) => {
        try {
          URL.revokeObjectURL(p.preview);
        } catch (e) {
          // Data URLs can't be revoked, ignore
        }
      });
    };
  }, [pages]);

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
      setOrganizedBlob(null);

      // Generate thumbnails for all pages
      const thumbnails = await Promise.all(
        Array.from({ length: count }, (_, i) =>
          generateThumbnail(file, i + 1).then((preview) => ({
            originalIndex: i,
            displayOrder: i,
            preview,
            rotation: 0,
            deleted: false,
          }))
        )
      );
      setPages(thumbnails);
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

  // --- Page operations ---

  const movePage = (fromIndex: number, toIndex: number) => {
    setPages((prev) => {
      const newPages = [...prev];
      const [moved] = newPages.splice(fromIndex, 1);
      newPages.splice(toIndex, 0, moved);
      // Update displayOrder
      return newPages.map((p, i) => ({ ...p, displayOrder: i }));
    });
  };

  const movePageLeft = (index: number) => {
    if (index === 0) return;
    movePage(index, index - 1);
  };

  const movePageRight = (index: number) => {
    if (index === pages.length - 1) return;
    movePage(index, index + 1);
  };

  const toggleDeletePage = (index: number) => {
    setPages((prev) =>
      prev.map((p, i) =>
        i === index ? { ...p, deleted: !p.deleted } : p
      )
    );
  };

  const restoreAllPages = () => {
    setPages((prev) => prev.map((p) => ({ ...p, deleted: false })));
  };

  const rotatePage = (index: number, delta: number) => {
    setPages((prev) =>
      prev.map((p, i) =>
        i === index ? { ...p, rotation: (p.rotation + delta + 360) % 360 } : p
      )
    );
  };

  const resetAll = () => {
    setPages((prev) =>
      prev.map((p) => ({ ...p, rotation: 0, deleted: false, displayOrder: prev.indexOf(p) }))
    );
  };

  const getActivePages = () => pages.filter((p) => !p.deleted);

  const hasChanges = () => {
    return (
      pages.some((p) => p.deleted) ||
      pages.some((p) => p.rotation !== 0) ||
      pages.some((p, i) => p.displayOrder !== i)
    );
  };

  const handleOrganize = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    const activePages = getActivePages();
    if (activePages.length === 0) {
      setError('All pages have been deleted. Please restore at least one page.');
      return;
    }

    setError(null);
    setIsOrganizing(true);
    setProgress(0);
    setDownloadReady(false);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      const pageOrder = activePages.map((p) => p.originalIndex);
      const removedPages = new Set(pages.filter((p) => p.deleted).map((p) => p.originalIndex));
      const rotations: Record<number, number> = {};
      activePages.forEach((p) => {
        if (p.rotation !== 0) {
          rotations[p.originalIndex] = p.rotation;
        }
      });

      workerRef.current.postMessage({
        type: 'organize',
        data: {
          file,
          pageOrder,
          removedPages,
          rotations,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during organizing.');
      setIsOrganizing(false);
    }
  };

  const handleOrganizeComplete = (blob: Blob) => {
    setOrganizedBlob(blob);
    setIsOrganizing(false);
    setDownloadReady(true);
  };

  const handleDownload = () => {
    if (!organizedBlob || !file) return;

    const url = URL.createObjectURL(organizedBlob);
    const a = document.createElement('a');
    a.href = url;
    const baseName = file.name.replace(/\.pdf$/i, '');
    a.download = `${baseName}-organized.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setFileSize(0);
    setPages([]);
    setError(null);
    setDownloadReady(false);
    setOrganizedBlob(null);
    setProgress(0);
    setIsOrganizing(false);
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
      <h1 className="text-3xl font-bold mb-8">Organize PDF</h1>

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

          {/* Toolbar */}
          <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <div className="flex flex-wrap justify-between items-center gap-4">
              <button
                onClick={resetAll}
                disabled={isOrganizing || !hasChanges()}
                className="px-4 py-2 rounded-lg bg-white border border-gray-300 text-gray-700 font-medium hover:bg-gray-100 disabled:opacity-50 transition-colors"
              >
                ↺ Reset Order & Changes
              </button>
              <div className="text-sm text-gray-600">
                {getActivePages().length} of {pageCount} page{pageCount !== 1 ? 's' : ''} selected
              </div>
            </div>
          </div>

          {/* Page Grid */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4">Pages</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
              {pages.map((page, index) => (
                <div key={page.originalIndex} className="flex flex-col items-center">
                  <div
                    className="relative w-40 h-52 rounded-lg border overflow-hidden flex-shrink-0 bg-gray-100 group"
                    style={{
                      borderColor: page.deleted ? 'red-500' : 'gray-300',
                      opacity: page.deleted ? 0.5 : 1,
                    }}
                  >
                    {page.preview ? (
                      <img
                        src={page.preview}
                        alt={`Page ${page.originalIndex + 1}`}
                        className="w-full h-full object-cover"
                        style={{ transform: `rotate(${page.rotation}deg)` }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                        PDF
                      </div>
                    )}
                    <div className="absolute top-2 left-2 bg-black bg-opacity-60 text-white text-xs px-2 py-0.5 rounded">
                      {index + 1}
                    </div>
                    {page.rotation !== 0 && (
                      <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded">
                        {page.rotation}°
                      </div>
                    )}
                    {page.deleted && (
                      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-red-600 text-white text-xs px-2 py-0.5 rounded">
                        Deleted
                      </div>
                    )}
                  </div>

                  <div className="flex gap-1 mt-2">
                    <button
                      onClick={() => movePageLeft(index)}
                      disabled={isOrganizing || index === 0}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Move Left"
                    >
                      ←
                    </button>
                    <button
                      onClick={() => movePageRight(index)}
                      disabled={isOrganizing || index === pages.length - 1}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Move Right"
                    >
                      →
                    </button>
                    <button
                      onClick={() => toggleDeletePage(index)}
                      disabled={isOrganizing}
                      className={`px-2 py-1 rounded text-xs border transition-colors
                        ${page.deleted
                          ? 'bg-green-100 border-green-400 text-green-700 hover:bg-green-200'
                          : 'border-gray-300 text-gray-700 hover:bg-gray-100'}`}
                      title={page.deleted ? 'Restore Page' : 'Delete Page'}
                    >
                      {page.deleted ? 'Restore' : 'Del'}
                    </button>
                    <button
                      onClick={() => rotatePage(index, 90)}
                      disabled={isOrganizing}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Rotate 90°"
                    >
                      ↻
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            <button
              onClick={handleOrganize}
              disabled={
                isOrganizing ||
                getActivePages().length === 0 ||
                (!hasChanges() && !downloadReady)
              }
              className={`flex-1 py-4 rounded-xl font-medium transition-colors
                ${isOrganizing
                  ? 'bg-gray-400 text-white cursor-not-allowed'
                  : getActivePages().length === 0
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
            >
              {isOrganizing ? `Organizing (${progress}%)` : 'Download Organized PDF'}
            </button>
          </div>
        </div>
      )}

      {downloadReady && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <p className="text-green-800 font-medium mb-2">Organization Complete!</p>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download Organized PDF
          </button>
        </div>
      )}
    </div>
  );
}
