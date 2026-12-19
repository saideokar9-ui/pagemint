'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface PageThumbnail {
  pageNumber: number;
  preview: string;
  selected: boolean;
}

interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export default function CropPDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [pageWidth, setPageWidth] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  const [pageThumbnails, setPageThumbnails] = useState<PageThumbnail[]>([]);
  const [margins, setMargins] = useState<Margins>({ top: 0, bottom: 0, left: 0, right: 0 });
  const [linkMargins, setLinkMargins] = useState(true);
  const [pageRanges, setPageRanges] = useState('1-9999');
  const [isCropping, setIsCropping] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Initialize Web Worker for cropping
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/crop.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Crop worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          const blob = event.data.data as Blob;
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);
          setIsCropping(false);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Cropping failed');
          setIsCropping(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsCropping(false);
      };
    }

    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      pageThumbnails.forEach((p) => {
        try {
          URL.revokeObjectURL(p.preview);
        } catch {
          // Ignore
        }
      });
      if (downloadUrl) {
        try {
          URL.revokeObjectURL(downloadUrl);
        } catch {
          // Ignore
        }
      }
    };
  }, [pageThumbnails, downloadUrl]);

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
    setDownloadUrl(null);
    setPageThumbnails([]);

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

      const firstPage = pdf.getPage(0);
      const { width, height } = firstPage.getSize();

      setFile(file);
      setPageCount(count);
      setFileSize(file.size);
      setPageWidth(width);
      setPageHeight(height);
      setMargins({ top: 0, bottom: 0, left: 0, right: 0 });
      setPageRanges('1-' + count);

      // Generate thumbnails for all pages
      const thumbnails = await Promise.all(
        Array.from({ length: count }, (_, i) =>
          generateThumbnail(file, i + 1).then((preview) => ({
            pageNumber: i + 1,
            preview,
            selected: true,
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

  const togglePage = (pageNumber: number) => {
    setPageThumbnails((prev) =>
      prev.map((t) =>
        t.pageNumber === pageNumber ? { ...t, selected: !t.selected } : t
      )
    );
  };

  const selectAllPages = () => {
    setPageThumbnails((prev) => prev.map((t) => ({ ...t, selected: true })));
  };

  const deselectAllPages = () => {
    setPageThumbnails((prev) => prev.map((t) => ({ ...t, selected: false })));
  };

  const handleMarginChange = (key: keyof Margins, value: number) => {
    setMargins((prev) => {
      const next = { ...prev, [key]: value };
      if (linkMargins) {
        return { top: value, bottom: value, left: value, right: value };
      }
      return next;
    });
  };

  const applyPreset = (preset: Margins) => {
    setMargins(preset);
  };

  const hexToRgb = (hex: string): { r: number; g: number; b: number } => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (result) {
      return {
        r: parseInt(result[1], 16) / 255,
        g: parseInt(result[2], 16) / 255,
        b: parseInt(result[3], 16) / 255,
      };
    }
    return { r: 0, g: 0, b: 0 };
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const newPageWidth = pageWidth - margins.left - margins.right;
  const newPageHeight = pageHeight - margins.top - margins.bottom;
  const cropTooLarge = newPageWidth <= 0 || newPageHeight <= 0;

  const handleCrop = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    if (cropTooLarge) {
      setError('Crop margins leave no visible page area. Reduce margins.');
      return;
    }

    setError(null);
    setIsCropping(true);
    setProgress(0);
    setDownloadUrl(null);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      const selectedPages = pageThumbnails.filter((t) => t.selected).map((t) => t.pageNumber);
      if (selectedPages.length === 0) {
        setError('Please select at least one page.');
        setIsCropping(false);
        return;
      }

      workerRef.current.postMessage({
        type: 'crop',
        data: {
          file,
          margins,
          pageRanges,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during cropping.');
      setIsCropping(false);
    }
  };

  const handleDownload = () => {
    if (!downloadUrl) return;

    const a = document.createElement('a');
    a.href = downloadUrl;
    const baseName = file?.name.replace(/\.pdf$/i, '') || 'cropped';
    a.download = `${baseName}-cropped.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(downloadUrl);
    setDownloadUrl(null);
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setFileSize(0);
    setPageWidth(0);
    setPageHeight(0);
    setPageThumbnails([]);
    setMargins({ top: 0, bottom: 0, left: 0, right: 0 });
    setLinkMargins(true);
    setPageRanges('1-9999');
    setError(null);
    setDownloadUrl(null);
    setProgress(0);
    setIsCropping(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">Crop PDF</h1>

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
                {pageWidth && pageHeight && (
                  <> • Page size: {Math.round(pageWidth)}pt × {Math.round(pageHeight)}pt</>
                )}
              </p>
            </div>
            <button
              onClick={handleReset}
              className="text-red-500 hover:text-red-700 text-sm font-medium"
            >
              Change file
            </button>
          </div>

          {/* Settings */}
          <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <h2 className="text-lg font-semibold mb-4">Crop Settings</h2>

            {/* Margin Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              {(
                [
                  { key: 'top' as const, label: 'Top' },
                  { key: 'bottom' as const, label: 'Bottom' },
                  { key: 'left' as const, label: 'Left' },
                  { key: 'right' as const, label: 'Right' },
                ] as { key: keyof Margins; label: string }[]
              ).map(({ key, label }) => (
                <div key={label} className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-gray-700">{label}</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={margins[key]}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 0) {
                        handleMarginChange(key, val);
                      }
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                  />
                </div>
              ))}
            </div>

            {/* Link toggles */}
            <div className="flex items-center gap-2 mb-6">
              <input
                type="checkbox"
                checked={linkMargins}
                onChange={(e) => setLinkMargins(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label className="text-sm text-gray-700">Link all margins (trim uniformly)</label>
            </div>

            {/* Quick Presets */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Quick Presets
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => applyPreset({ top: 0, bottom: 0, left: 0, right: 0 })}
                  className={`px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                    margins.top === 0 && margins.bottom === 0 && margins.left === 0 && margins.right === 0
                      ? 'bg-blue-100 border-blue-500 text-blue-700'
                      : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                  }`}
                >
                  None
                </button>
                <button
                  onClick={() => applyPreset({ top: 20, bottom: 20, left: 20, right: 20 })}
                  className={`px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                    margins.top === 20 && margins.bottom === 20 && margins.left === 20 && margins.right === 20
                      ? 'bg-blue-100 border-blue-500 text-blue-700'
                      : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                  }`}
                >
                  Small (20pt)
                </button>
                <button
                  onClick={() => applyPreset({ top: 40, bottom: 40, left: 40, right: 40 })}
                  className={`px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                    margins.top === 40 && margins.bottom === 40 && margins.left === 40 && margins.right === 40
                      ? 'bg-blue-100 border-blue-500 text-blue-700'
                      : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                  }`}
                >
                  Medium (40pt)
                </button>
                <button
                  onClick={() => applyPreset({ top: 72, bottom: 72, left: 72, right: 72 })}
                  className={`px-3 py-1.5 rounded border text-xs font-medium transition-colors ${
                    margins.top === 72 && margins.bottom === 72 && margins.left === 72 && margins.right === 72
                      ? 'bg-blue-100 border-blue-500 text-blue-700'
                      : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                  }`}
                >
                  Large (72pt)
                </button>
              </div>
            </div>

            {/* Page Ranges */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Apply to Pages
              </label>
              <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                <input
                  type="text"
                  value={pageRanges}
                  onChange={(e) => setPageRanges(e.target.value)}
                  placeholder="e.g. 1-3, 5"
                  className="flex-1 px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <div className="flex gap-2">
                  <button
                    onClick={selectAllPages}
                    className="text-xs px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-100 text-gray-700"
                  >
                    Select All
                  </button>
                  <button
                    onClick={deselectAllPages}
                    className="text-xs px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-100 text-gray-700"
                  >
                    Deselect All
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Use commas to separate. Example: 1-3, 5
              </p>
            </div>
          </div>

          {/* Page Grid with live CSS crop overlay */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">
                Pages ({pageThumbnails.filter((t) => t.selected).length} of {pageCount} selected)
              </h2>
              {cropTooLarge && (
                <span className="text-sm text-red-600">
                  Crop too large - reduce margins
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {pageThumbnails.map((thumb) => (
                <div key={thumb.pageNumber} className="flex flex-col items-center">
                  <div
                    className={`relative w-32 h-40 rounded-lg border overflow-hidden flex-shrink-0 cursor-pointer
                      ${thumb.selected ? 'border-blue-500 ring-2 ring-blue-500' : 'border-gray-300 hover:border-gray-400'}`}
                    onClick={() => togglePage(thumb.pageNumber)}
                  >
                    {thumb.preview ? (
                      <>
                        <img
                          src={thumb.preview}
                          alt={`Page ${thumb.pageNumber}`}
                          className="w-full h-full object-cover"
                        />
                        {/* Live crop overlay */}
                        <div
                          className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
                          style={{
                            top: `${(margins.top / pageHeight) * 100}%`,
                            left: `${(margins.left / pageWidth) * 100}%`,
                            right: `${(margins.right / pageWidth) * 100}%`,
                            bottom: `${(margins.bottom / pageHeight) * 100}%`,
                          }}
                        >
                          <div
                            className="w-full h-full border-2 border-blue-500/80 bg-blue-500/10"
                            style={cropTooLarge ? { borderStyle: 'dashed' } : undefined}
                          />
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-gray-400 bg-gray-100">
                        PDF
                      </div>
                    )}
                    <div className="absolute top-2 left-2 bg-black bg-opacity-60 text-white text-xs px-2 py-0.5 rounded">
                      {thumb.pageNumber}
                    </div>
                    {thumb.selected && (
                      <div className="absolute top-2 right-2 bg-blue-600 text-white text-xs px-2 py-0.5 rounded">
                        ✓
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 mt-1 text-center">
                    Page {thumb.pageNumber}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Crop Button */}
          <button
            onClick={handleCrop}
            disabled={isCropping || pageThumbnails.filter((t) => t.selected).length === 0 || cropTooLarge}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isCropping
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : pageThumbnails.filter((t) => t.selected).length === 0 || cropTooLarge
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isCropping ? `Cropping (${progress}%)` : 'Crop PDF'}
          </button>
        </div>
      )}

      {downloadUrl && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-2">Crop Complete!</h2>
          <p className="text-sm text-green-700 mb-4">
            Your cropped PDF is ready for download.
          </p>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download Cropped PDF
          </button>
        </div>
      )}
    </div>
  );
}
