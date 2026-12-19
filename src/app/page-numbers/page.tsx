'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

type NumberPosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
type NumberFormat = '1' | 'page-1' | 'page-1-of-n';

interface PageThumbnail {
  pageNumber: number;
  preview: string;
  selected: boolean;
}

export default function PageNumbersPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [pageThumbnails, setPageThumbnails] = useState<PageThumbnail[]>([]);
  const [position, setPosition] = useState<NumberPosition>('bottom-center');
  const [format, setFormat] = useState<NumberFormat>('page-1-of-n');
  const [startingNumber, setStartingNumber] = useState(1);
  const [fontSize, setFontSize] = useState(12);
  const [color, setColor] = useState('#000000');
  const [margin, setMargin] = useState(36);
  const [pageRanges, setPageRanges] = useState('1-9999'); // all pages
  const [isAddingNumbers, setIsAddingNumbers] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Initialize Web Worker for page numbers
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/pageNumbers.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Page Numbers worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          const blob = event.data.data as Blob;
          const url = URL.createObjectURL(blob);
          setDownloadUrl(url);
          setIsAddingNumbers(false);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Adding page numbers failed');
          setIsAddingNumbers(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsAddingNumbers(false);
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

      setFile(file);
      setPageCount(count);
      setFileSize(file.size);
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

  const handleAddPageNumbers = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    setError(null);
    setIsAddingNumbers(true);
    setProgress(0);
    setDownloadUrl(null);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      const selectedPages = pageThumbnails.filter((t) => t.selected).map((t) => t.pageNumber);
      if (selectedPages.length === 0) {
        setError('Please select at least one page.');
        setIsAddingNumbers(false);
        return;
      }

      workerRef.current.postMessage({
        type: 'pageNumbers',
        data: {
          file,
          position,
          format,
          startingNumber,
          fontSize,
          color: hexToRgb(color),
          margin,
          pageRanges,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during adding page numbers.');
      setIsAddingNumbers(false);
    }
  };

  const handleDownload = () => {
    if (!downloadUrl) return;

    const a = document.createElement('a');
    a.href = downloadUrl;
    const baseName = file?.name.replace(/\.pdf$/i, '') || 'page-numbered';
    a.download = `${baseName}-numbered.pdf`;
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
    setPosition('bottom-center');
    setFormat('page-1-of-n');
    setStartingNumber(1);
    setFontSize(12);
    setColor('#000000');
    setMargin(36);
    setPageRanges('1-9999');
    setError(null);
    setDownloadUrl(null);
    setProgress(0);
    setIsAddingNumbers(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Compute the preview text for page 1 (or first selected page)
  const getPreviewNumber = (pageNumber: number): string => {
    if (format === '1') return String(pageNumber);
    if (format === 'page-1') return `Page ${pageNumber}`;
    return `Page ${pageNumber} of ${pageCount}`;
  };

  const previewNumber = pageThumbnails.length > 0
    ? getPreviewNumber(pageThumbnails.find((t) => t.selected)?.pageNumber ?? 1)
    : '';

  const colorPresets = [
    { label: 'Black', hex: '#000000' },
    { label: 'Gray', hex: '#666666' },
    { label: 'Blue', hex: '#0000ff' },
  ];

  const positionButtons = [
    { value: 'top-left', label: 'Top-Left' },
    { value: 'top-center', label: 'Top-Center' },
    { value: 'top-right', label: 'Top-Right' },
    { value: 'bottom-left', label: 'Bottom-Left' },
    { value: 'bottom-center', label: 'Bottom-Center' },
    { value: 'bottom-right', label: 'Bottom-Right' },
  ] as { value: NumberPosition; label: string }[];

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">Add Page Numbers</h1>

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
            <h2 className="text-lg font-semibold mb-4">Page Number Settings</h2>

            {/* Position */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Position
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {positionButtons.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setPosition(opt.value)}
                    className={`px-3 py-2 rounded border text-sm font-medium ${
                      position === opt.value
                        ? 'bg-blue-100 border-blue-500 text-blue-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Format */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Format
              </label>
              <div className="flex gap-2">
                {(
                  [
                    { value: '1', label: '1' },
                    { value: 'page-1', label: 'Page 1' },
                    { value: 'page-1-of-n', label: 'Page 1 of N' },
                  ] as { value: NumberFormat; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setFormat(opt.value)}
                    className={`px-4 py-2 rounded border text-sm font-medium ${
                      format === opt.value
                        ? 'bg-blue-100 border-blue-500 text-blue-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    {opt.value === '1' ? '1' : opt.value === 'page-1' ? 'Page 1' : 'Page 1 of N'}
                  </button>
                ))}
              </div>
            </div>

            {/* Starting Number */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Starting Number
              </label>
              <input
                type="number"
                min="0"
                value={startingNumber}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (!isNaN(val) && val >= 0) {
                    setStartingNumber(val);
                  }
                }}
                className="w-32 px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>

            {/* Font Size, Color, Margin */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Font Size: {fontSize}px
                </label>
                <input
                  type="range"
                  min="6"
                  max="72"
                  value={fontSize}
                  onChange={(e) => setFontSize(parseInt(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Color
                </label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-12 h-8 cursor-pointer"
                  />
                  {colorPresets.map((preset) => (
                    <button
                      key={preset.hex}
                      onClick={() => setColor(preset.hex)}
                      className={`px-2 py-1 rounded text-xs border ${
                        color === preset.hex
                          ? 'bg-blue-100 border-blue-500 text-blue-700'
                          : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Margin: {margin}pt
                </label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={margin}
                  onChange={(e) => setMargin(parseInt(e.target.value))}
                  className="w-full"
                />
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
                  placeholder="e.g. 2-10"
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
                Use commas to separate. Example: 2-10
              </p>
            </div>
          </div>

          {/* Page Grid with live CSS overlay preview */}
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">
                Pages ({pageThumbnails.filter((t) => t.selected).length} of {pageCount} selected)
              </h2>
              <span className="text-sm text-gray-600">
                Preview: {previewNumber}
              </span>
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
                        {/* Live page number overlay */}
                        <div
                          className="absolute flex pointer-events-none"
                          style={{
                            left: position.includes('left')
                              ? margin / 2
                              : position.includes('center')
                              ? '50%'
                              : 'auto',
                            right: position.includes('right')
                              ? margin / 2
                              : 'auto',
                            top: position.startsWith('top') ? margin / 2 : 'auto',
                            bottom: position.startsWith('bottom') ? margin / 2 : 'auto',
                            transform: position.includes('center') ? 'translateX(-50%)' : 'none',
                            color,
                            fontSize: `${Math.max(6, fontSize)}px`,
                          }}
                        >
                          {getPreviewNumber(thumb.pageNumber)}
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

          {/* Add Page Numbers Button */}
          <button
            onClick={handleAddPageNumbers}
            disabled={isAddingNumbers || pageThumbnails.filter((t) => t.selected).length === 0}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isAddingNumbers
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : pageThumbnails.filter((t) => t.selected).length === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isAddingNumbers ? `Adding Page Numbers (${progress}%)` : 'Add Page Numbers'}
          </button>
        </div>
      )}

      {downloadUrl && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-2">Page Numbers Complete!</h2>
          <p className="text-sm text-green-700 mb-4">
            Your PDF with page numbers is ready for download.
          </p>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download Page Numbered PDF
          </button>
        </div>
      )}
    </div>
  );
}
