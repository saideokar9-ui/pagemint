'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface FileWithMetadata {
  file: File;
  preview: string;
  pageCount: number;
  id: string;
}

export default function MergePDFPage() {
  const [files, setFiles] = useState<FileWithMetadata[]>([]);
  const [isMerging, setIsMerging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mergedBlob, setMergedBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const cancelTokenRef = useRef<AbortController | null>(null);

  // Initialize Web Worker for PDF merging
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/merge.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Merge worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          handleMergeComplete(event.data.data);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Merge failed');
          setIsMerging(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsMerging(false);
      };
    }

    return () => {
      files.forEach(f => URL.revokeObjectURL(f.preview));
      if (workerRef.current) workerRef.current.terminate();
    };
  }, [files]);

  const generateThumbnail = async (file: File): Promise<string> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);

      const scale = 0.5;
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

  const getPageCount = async (file: File): Promise<number> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      return pdf.getPageCount();
    } catch (err) {
      console.error('Page count failed', err);
      return 0;
    }
  };

  const validateFile = async (file: File): Promise<FileWithMetadata | null> => {
    // 0-byte check
    if (file.size === 0) {
      setError(`File "${file.name}" is empty (0 bytes) and cannot be processed.`);
      return null;
    }

    // Try to load the PDF to check for corruption/password protection
    let pageCount = 0;
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      pageCount = pdf.getPageCount();

      if (pageCount > 50) {
        setError(`File "${file.name}" has ${pageCount} pages. Large files (>50 pages) may take longer to process.`);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '';
      // pdf-lib throws specific errors for password-protected files
      if (errorMessage.includes('password') || errorMessage.includes('encrypted') || errorMessage.includes('decrypt')) {
        setError(`File "${file.name}" is password-protected and cannot be processed.`);
      } else {
        setError(`File "${file.name}" is corrupted or not a valid PDF.`);
      }
      return null;
    }

    const preview = await generateThumbnail(file);

    return {
      file,
      preview,
      pageCount,
      id: Math.random().toString(36).substring(7)
    };
  };

  const processFile = async (file: File): Promise<void> => {
    const validated = await validateFile(file);
    if (validated) {
      setFiles(prev => {
        // Check for duplicate filenames
        const duplicate = prev.find(f => f.file.name === validated.file.name);
        if (duplicate) {
          setError(`Duplicate filename detected: "${validated.file.name}". Both files will be included with unique identifiers.`);
        }
        return [...prev, validated];
      });
    }
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    setError(null);
    const results = await Promise.all(acceptedFiles.map(f => processFile(f)));
    // Results already added via setFiles in processFile
  }, []);

  const removeFile = (id: string) => {
    setFiles(prev => {
      const fileToRemove = prev.find(f => f.id === id);
      if (fileToRemove) URL.revokeObjectURL(fileToRemove.preview);
      return prev.filter(f => f.id !== id);
    });
  };

  const moveFile = (id: string, direction: 'up' | 'down') => {
    setFiles(prev => {
      const index = prev.findIndex(f => f.id === id);
      if (index === -1) return prev;
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;

      const newFiles = [...prev];
      [newFiles[index], newFiles[newIndex]] = [newFiles[newIndex], newFiles[index]];
      return newFiles;
    });
  };

  const handleMergeComplete = (blob: Blob) => {
    setMergedBlob(blob);
    setIsMerging(false);

    // Auto-download the merged PDF
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pagemint-merged.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      setError('Please select at least two PDF files to merge.');
      return;
    }

    setIsMerging(true);
    setProgress(0);
    setError(null);
    cancelTokenRef.current = new AbortController();

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      const order = files.map((_, index) => index);

      workerRef.current.postMessage({
        type: 'merge',
        data: {
          files,
          order,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during merging.');
      setIsMerging(false);
    }
  };

  // Drag and drop handlers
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

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    const droppedFiles = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));

    setError(null);
    droppedFiles.forEach(f => processFile(f));
  }, []);

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">Merge PDF</h1>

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
          multiple
          accept=".pdf"
          className="hidden"
          onChange={e => {
            if (e.target.files) {
              const filesList = Array.from(e.target.files);
              setError(null);
              filesList.forEach(f => processFile(f));
            }
          }}
        />
        <div className="text-gray-600">
          <p className="text-lg font-medium">Drag & drop PDFs here</p>
          <p className="text-sm">or click to browse files</p>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg border border-red-200">
          {error}
        </div>
      )}

      {files.length > 0 && (
        <div className="mt-12">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Your Files ({files.length})</h2>
            <button
              onClick={handleMerge}
              disabled={isMerging}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {isMerging ? `Merging (${progress}%)` : 'Merge PDFs'}
            </button>
          </div>

          <div className="space-y-4">
            {files.map((f, i) => (
              <div key={f.id} className="flex items-center p-4 bg-white border rounded-xl shadow-sm">
                <div className="w-16 h-20 bg-gray-100 rounded border overflow-hidden flex-shrink-0">
                  {f.preview ? (
                    <img src={f.preview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">PDF</div>
                  )}
                </div>

                <div className="ml-4 flex-grow min-w-0">
                  <p className="font-medium truncate text-gray-900">{f.file.name}</p>
                  <p className="text-sm text-gray-500">
                    {f.pageCount} pages • {(f.file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => moveFile(f.id, 'up')}
                    disabled={i === 0}
                    className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => moveFile(f.id, 'down')}
                    disabled={i === files.length - 1}
                    className="p-1 hover:bg-gray-100 rounded disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    onClick={() => removeFile(f.id)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {mergedBlob && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <p className="text-green-800 font-medium mb-2">Success! Your files have been merged.</p>
          <div className="text-sm text-green-700">
            Total pages: {files.reduce((acc, f) => acc + f.pageCount, 0)}
            <br />
            Total size: {(mergedBlob.size / 1024 / 1024).toFixed(2)} MB
          </div>
        </div>
      )}
    </div>
  );
}
