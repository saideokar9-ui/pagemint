'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface ProtectForm {
  userPassword: string;
  ownerPassword: string;
  allowPrinting: boolean;
  allowCopy: boolean;
  allowModify: boolean;
}

export default function ProtectPDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [form, setForm] = useState<ProtectForm>({
    userPassword: '',
    ownerPassword: '',
    allowPrinting: true,
    allowCopy: true,
    allowModify: true,
  });
  const [isProtecting, setIsProtecting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Initialize Web Worker for PDF protection
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/protect.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Protect worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          const url = URL.createObjectURL(event.data.data as Blob);
          setDownloadUrl(url);
          setIsProtecting(false);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Protection failed');
          setIsProtecting(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsProtecting(false);
      };
    }

    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (downloadUrl) {
        try {
          URL.revokeObjectURL(downloadUrl);
        } catch {
          // Ignore
        }
      }
    };
  }, [downloadUrl]);

  const generateThumbnail = async (file: File): Promise<string> => {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);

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

      setFile(file);
      setPageCount(count);
      setFileSize(file.size);

      // Check if already password-protected
      try {
        const pdfNoIgnore = await PDFDocument.load(arrayBuffer, {});
        // If we get here without error, it's not password protected (in terms of ignoreEncryption)
      } catch (e) {
        // It's password protected
      }

      // Generate first-page thumbnail
      const preview = await generateThumbnail(file);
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

  const handleSubmit = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    if (form.userPassword.trim().length === 0) {
      setError('User password is required.');
      return;
    }

    setError(null);
    setIsProtecting(true);
    setProgress(0);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      workerRef.current.postMessage({
        type: 'protect',
        data: {
          file,
          userPassword: form.userPassword,
          ownerPassword: form.userPassword,
          allowPrinting: form.allowPrinting,
          allowCopy: form.allowCopy,
          allowModify: form.allowModify,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during protection.');
      setIsProtecting(false);
    }
  };

  const handleDownload = () => {
    if (!downloadUrl) return;

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = 'protected.pdf';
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
    setForm({
      userPassword: '',
      ownerPassword: '',
      allowPrinting: true,
      allowCopy: true,
      allowModify: true,
    });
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
      <h1 className="text-3xl font-bold mb-8">Protect PDF</h1>

      {/* Upload Dropzone */}
      <div
        onDragEnter={() => setIsDragActive(true)}
        onDragLeave={() => setIsDragActive(false)}
        onDragOver={() => setIsDragActive(false)}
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

          {/* Protection Settings */}
          <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <h2 className="text-lg font-semibold mb-4">Protection Settings</h2>

            {/* User Password */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                User Password
              </label>
              <input
                type="password"
                value={form.userPassword}
                onChange={(e) => setForm({ ...form, userPassword: e.target.value })}
                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
                placeholder="Enter user password"
              />
            </div>

            {/* Permission checkboxes */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowPrinting}
                    onChange={(e) => setForm({ ...form, allowPrinting: e.target.checked })}
                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Allow printing</span>
                </label>
              </div>
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowCopy}
                    onChange={(e) => setForm({ ...form, allowCopy: e.target.checked })}
                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Allow copying text</span>
                </label>
              </div>
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowModify}
                    onChange={(e) => setForm({ ...form, allowModify: e.target.checked })}
                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Allow modifying</span>
                </label>
              </div>
            </div>
          </div>

          {/* Action button */}
          <button
            onClick={handleSubmit}
            disabled={isProtecting}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isProtecting
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isProtecting ? `Protecting (${progress}%)` : 'Protect & Download PDF'}
          </button>
        </div>
      )}

      {downloadUrl && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-2">Protection Complete!</h2>
          <p className="text-sm text-green-700 mb-4">
            Your password-protected PDF is ready for download.
          </p>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download Protected PDF
          </button>
        </div>
      )}
    </div>
  );
}
