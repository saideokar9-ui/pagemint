'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

type OutputFormat = 'png' | 'jpeg';
type Scale = 1 | 2 | 3;

interface PageThumbnail {
  pageNumber: number;
  preview: string;
  selected: boolean;
}

export default function PdfToImagesPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [pageThumbnails, setPageThumbnails] = useState<PageThumbnail[]>([]);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('png');
  const [scale, setScale] = useState<Scale>(1);
  const [jpegQuality, setJpegQuality] = useState(0.92);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadType, setDownloadType] = useState<'image' | 'zip'>('zip');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Initialize Web Worker for PDF-to-images conversion
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/pdfToImages.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('PDF to Images worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          const blob = event.data.data as Blob;
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);
          setIsConverting(false);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Conversion failed');
          setIsConverting(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsConverting(false);
      };
    }

    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  // Cleanup object URLs on unmount or reset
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

      setFile(file);
      setPageCount(count);
      setFileSize(file.size);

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

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const handleConvert = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    const selectedPages = pageThumbnails.filter((t) => t.selected).map((t) => t.pageNumber);
    if (selectedPages.length === 0) {
      setError('Please select at least one page.');
      return;
    }

    setError(null);
    setIsConverting(true);
    setProgress(0);
    setDownloadUrl(null);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      workerRef.current.postMessage({
        type: 'convert',
        data: {
          file,
          format: outputFormat,
          scale,
          quality: outputFormat === 'jpeg' ? jpegQuality : undefined,
          pages: selectedPages,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during conversion.');
      setIsConverting(false);
    }
  };

  const handleDownload = () => {
    if (!downloadUrl) return;

    const baseName = file?.name.replace(/\.pdf$/i, '') || 'pdf';
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = downloadType === 'zip'
      ? `${baseName}-images.zip`
      : `${baseName}-page-${pageThumbnails.find((t) => t.selected)?.pageNumber ?? 1}.${outputFormat}`;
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
    setPageThumbnails([]);
    setOutputFormat('png');
    setScale(1);
    setJpegQuality(0.92);
    setError(null);
    setDownloadUrl(null);
    setProgress(0);
    setIsConverting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">PDF to Images</h1>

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

          {/* Settings */}
          <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <h2 className="text-lg font-semibold mb-4">Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Format</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setOutputFormat('png')}
                    className={`px-4 py-2 rounded border text-sm font-medium ${
                      outputFormat === 'png'
                        ? 'bg-blue-100 border-blue-500 text-blue-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    PNG
                  </button>
                  <button
                    onClick={() => setOutputFormat('jpeg')}
                    className={`px-4 py-2 rounded border text-sm font-medium ${
                      outputFormat === 'jpeg'
                        ? 'bg-blue-100 border-blue-500 text-blue-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    JPG
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Scale: {scale}x
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3].map((s) => (
                    <button
                      key={s}
                      onClick={() => setScale(s as Scale)}
                      className={`px-4 py-2 rounded border text-sm font-medium ${
                        scale === s
                          ? 'bg-blue-100 border-blue-500 text-blue-700'
                          : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>
              {outputFormat === 'jpeg' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    JPG Quality: {Math.round(jpegQuality * 100)}%
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="1"
                    step="0.01"
                    value={jpegQuality}
                    onChange={(e) => setJpegQuality(parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Page Grid */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Pages ({pageThumbnails.filter((t) => t.selected).length} of {pageCount} selected)</h2>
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
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {pageThumbnails.map((thumb) => (
                <div key={thumb.pageNumber} className="flex flex-col items-center">
                  <div
                    className={`relative w-32 h-40 rounded-lg border overflow-hidden flex-shrink-0 cursor-pointer
                      ${thumb.selected ? 'border-blue-500 ring-2 ring-blue-500' : 'border-gray-300 hover:border-gray-400'}`}
                    onClick={() => togglePage(thumb.pageNumber)}
                  >
                    {thumb.preview ? (
                      <img
                        src={thumb.preview}
                        alt={`Page ${thumb.pageNumber}`}
                        className="w-full h-full object-cover"
                      />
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

          {/* Convert Button */}
          <button
            onClick={handleConvert}
            disabled={isConverting || pageThumbnails.filter((t) => t.selected).length === 0}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isConverting
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : pageThumbnails.filter((t) => t.selected).length === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isConverting ? `Converting (${progress}%)` : 'Convert to Images'}
          </button>
        </div>
      )}

      {downloadUrl && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-2">Conversion Complete!</h2>
          <p className="text-sm text-green-700 mb-4">
            Your {outputFormat.toUpperCase()} image{downloadType === 'zip' ? 's (zipped)' : ''} is ready.
          </p>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download {downloadType === 'zip' ? 'ZIP' : 'Image'}
          </button>
        </div>
      )}
    </div>
  );
}
