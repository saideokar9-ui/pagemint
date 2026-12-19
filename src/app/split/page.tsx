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

interface SplitResult {
  blobs: Blob[];
  fileName: string;
  mode: 'ranges' | 'all-pages' | 'toggle';
}

export default function SplitPDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [pageThumbnails, setPageThumbnails] = useState<PageThumbnail[]>([]);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [splitMode, setSplitMode] = useState<'ranges' | 'all-pages' | 'toggle'>('ranges');
  const [pageRanges, setPageRanges] = useState('');
  const [isSplitting, setIsSplitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [splitResults, setSplitResults] = useState<SplitResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);

  // Initialize Web Worker for PDF splitting
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/split.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Split worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          handleSplitComplete(event.data.data as Blob[]);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Split failed');
          setIsSplitting(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsSplitting(false);
      };
    }

    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  useEffect(() => {
    // Revoke thumbnail URLs on unmount or file change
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
      setPageRanges('');
      setSelectedPages([]);
      setSplitMode('ranges');
      setSplitResults(null);

      // Generate thumbnails for all pages
      const thumbnails = await Promise.all(
        Array.from({ length: count }, (_, i) =>
          generateThumbnail(file, i + 1).then((preview) => ({
            pageNumber: i + 1,
            preview,
            selected: false,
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

  const togglePage = (pageNumber: number) => {
    setSelectedPages((prev) =>
      prev.includes(pageNumber) ? prev.filter((p) => p !== pageNumber) : [...prev, pageNumber]
    );
    setPageThumbnails((prev) =>
      prev.map((t) =>
        t.pageNumber === pageNumber ? { ...t, selected: !t.selected } : t
      )
    );
  };

  const selectAllPages = () => {
    const all = Array.from({ length: pageCount }, (_, i) => i + 1);
    setSelectedPages(all);
    setPageThumbnails((prev) => prev.map((t) => ({ ...t, selected: true })));
  };

  const deselectAllPages = () => {
    setSelectedPages([]);
    setPageThumbnails((prev) => prev.map((t) => ({ ...t, selected: false })));
  };

  const validatePageRanges = (ranges: string): string[] => {
    if (!ranges.trim()) {
      throw new Error('Please enter page ranges to split.');
    }
    return ranges.split(',').filter((r) => r.trim().length > 0);
  };

  const handleSplit = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    setError(null);
    setIsSplitting(true);
    setProgress(0);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      const modeData: {
        file: File;
        mode: 'ranges' | 'all-pages' | 'toggle';
        pageRanges?: string[];
        selectedPages?: number[];
      } = {
        file,
        mode: splitMode,
      };

      if (splitMode === 'ranges') {
        const ranges = validatePageRanges(pageRanges);
        modeData.pageRanges = ranges;
      } else if (splitMode === 'toggle') {
        if (selectedPages.length === 0) {
          throw new Error('Please select at least one page to split.');
        }
        modeData.selectedPages = selectedPages;
      }

      workerRef.current.postMessage({
        type: 'split',
        data: modeData,
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during splitting.');
      setIsSplitting(false);
    }
  };

  const handleSplitComplete = (blobs: Blob[]) => {
    setIsSplitting(false);

    const fileName = file?.name.replace(/\.pdf$/i, '') || 'split';
    setSplitResults({
      blobs,
      fileName,
      mode: splitMode,
    });

    // Auto-download
    if (blobs.length === 1) {
      const url = URL.createObjectURL(blobs[0]);
      const a = document.createElement('a');
      a.href = url;
      a.download = splitMode === 'all-pages' ? `${fileName}-page-1.pdf` : `${fileName}-split.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else {
      // Multiple blobs - create a zip or download individually
      // The worker already zips for all-pages mode
      if (splitMode === 'all-pages') {
        const url = URL.createObjectURL(blobs[0]);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileName}-pages.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      } else {
        blobs.forEach((blob, index) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${fileName}-page-${index + 1}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        });
      }
    }
  };

  const resetSplit = () => {
    setFile(null);
    setPageCount(0);
    setFileSize(0);
    setPageThumbnails([]);
    setSelectedPages([]);
    setSplitMode('ranges');
    setPageRanges('');
    setError(null);
    setSplitResults(null);
    setProgress(0);
    setIsSplitting(false);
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
      <h1 className="text-3xl font-bold mb-8">Split PDF</h1>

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
              onClick={resetSplit}
              className="text-red-500 hover:text-red-700 text-sm font-medium"
            >
              Change file
            </button>
          </div>

          {/* Split Mode Selection */}
          <div className="mb-6 grid grid-cols-3 gap-3">
            <button
              onClick={() => {
                setSplitMode('ranges');
                setPageThumbnails((prev) => prev.map((t) => ({ ...t, selected: false })));
                setSelectedPages([]);
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors
                ${splitMode === 'ranges' ? 'bg-blue-100 border-blue-500 text-blue-700' : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'}`}
            >
              Page Ranges
            </button>
            <button
              onClick={() => {
                setSplitMode('all-pages');
                setPageThumbnails((prev) => prev.map((t) => ({ ...t, selected: false })));
                setSelectedPages([]);
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors
                ${splitMode === 'all-pages' ? 'bg-blue-100 border-blue-500 text-blue-700' : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'}`}
            >
              All Pages
            </button>
            <button
              onClick={() => {
                setSplitMode('toggle');
              }}
              className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors
                ${splitMode === 'toggle' ? 'bg-blue-100 border-blue-500 text-blue-700' : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'}`}
            >
              Select Pages
            </button>
          </div>

          {/* Mode-specific inputs */}
          {splitMode === 'ranges' && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Page Ranges
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={pageRanges}
                  onChange={(e) => setPageRanges(e.target.value)}
                  placeholder="e.g. 1-3, 5, 7-9"
                  className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Use commas to separate. Examples: 1-3, 5, 7-9
                </p>
              </div>
            </div>
          )}

          {splitMode === 'toggle' && (
            <div className="mb-6 flex justify-between items-center">
              <div>
                <p className="text-sm font-medium text-gray-700">
                  Select {selectedPages.length} of {pageCount} page{pageCount !== 1 ? 's' : ''}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={selectAllPages}
                  disabled={selectedPages.length === pageCount}
                  className="text-xs px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50"
                >
                  Select All
                </button>
                <button
                  onClick={deselectAllPages}
                  disabled={selectedPages.length === 0}
                  className="text-xs px-3 py-1.5 rounded border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50"
                >
                  Deselect All
                </button>
              </div>
            </div>
          )}

          {/* Page Grid */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4">Pages</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {pageThumbnails.map((thumb) => (
                <div
                  key={thumb.pageNumber}
                  className="flex flex-col items-center"
                >
                  <div
                    className={`relative w-32 h-40 rounded-lg border overflow-hidden flex-shrink-0 cursor-pointer group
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

          {/* Split Button */}
          <button
            onClick={handleSplit}
            disabled={isSplitting || pageThumbnails.length === 0}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isSplitting
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isSplitting ? `Splitting (${progress}%)` : 'Split PDF'}
          </button>
        </div>
      )}

      {splitResults && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <p className="text-green-800 font-medium mb-2">Split Complete!</p>
          <div className="text-sm text-green-700">
            Output files: {splitResults.blobs.length}
            <br />
            Mode: {splitMode === 'all-pages' ? 'All pages (zipped)' : splitMode === 'toggle' ? 'Selected pages' : 'Page ranges'}
          </div>
        </div>
      )}
    </div>
  );
}
