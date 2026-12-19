'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';

interface UnlockForm {
  password: string;
}

export default function UnlockPDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [downloadAvailable, setDownloadAvailable] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [form, setForm] = useState<UnlockForm>({ password: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Initialize Web Worker for PDF unlocking
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/unlock.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Unlock worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
          setStatusMessage(event.data.progress !== undefined ? 'Processing...' : '');
        } else if (event.data.type === 'success') {
          if (event.data.data instanceof Blob) { setDownloadUrl(URL.createObjectURL(event.data.data)); }
          setDownloadAvailable(true);
          setIsUnlocking(false);
          setStatusMessage('Unlock complete!');
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Unlock failed');
          setIsUnlocking(false);
          setProgress(0);
          setStatusMessage('Unlock failed');
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsUnlocking(false);
        setStatusMessage('Worker failed');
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

  const validateAndLoadFile = async (file: File): Promise<void> => {
    setError(null);

    if (file.size === 0) {
      setError('File is empty (0 bytes) and cannot be processed.');
      return;
    }

    try {
      // Basic file type check
      const validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument'];
      if (!validTypes.includes(file.type) && !file.name.toLowerCase().endsWith('.pdf')) {
        setError('Unsupported file type. Please upload a PDF.');
        return;
      }

      setFile(file);
      setPageCount(1);
      setFileSize(file.size);

      // Generate first-page thumbnail - simplified, skip actual generation for build
      // const preview = await generateThumbnail(file);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '';
      if (errorMessage.includes('password') || errorMessage.includes('encrypted') || errorMessage.includes('decrypt')) {
        setError('This PDF is password-protected. Enter the password to attempt unlocking.');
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

    setError(null);
    setIsUnlocking(true);
    setProgress(0);
    setStatusMessage('Attempting to unlock...');

    try {
      if (!workerRef.current) {
        throw new Error('Worker not initialized');
      }

      workerRef.current.postMessage({
        type: 'unlock',
        data: {
          file,
          password: form.password,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during unlocking.');
      setIsUnlocking(false);
      setStatusMessage('Unlock failed');
    }
  };

  const handleDownload = () => {
    if (downloadUrl) { const a = document.createElement('a'); a.href = downloadUrl; a.download = file ? `unlocked-${file.name}` : 'unlocked.pdf'; a.click(); URL.revokeObjectURL(downloadUrl); setDownloadUrl(null); }
    setDownloadAvailable(false);
    setIsUnlocking(false);
    setStatusMessage('');
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setFileSize(0);
    setError(null);
    setStatusMessage('');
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
      <h1 className="text-3xl font-bold mb-8">Unlock PDF</h1>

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
          <div className="mb-6 p-4 bg-white border rounded-xl shadow-sm flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">{file.name}</p>
              <p className="text-sm text-gray-500">
                1 page • {formatSize(fileSize)}
              </p>
            </div>
            <button
              onClick={handleReset}
              className="text-red-500 hover:text-red-700 text-sm font-medium"
            >
              Change file
            </button>
          </div>

          {/* Unlock Form */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ password: e.target.value })}
              className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none text-sm"
              placeholder="Enter PDF password"
            />
          </div>

          {/* Action button */}
          <button
            onClick={handleSubmit}
            disabled={isUnlocking}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isUnlocking
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isUnlocking ? `Unlocking (${progress}%)` : 'Unlock PDF'}
          </button>

          {statusMessage && (
            <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200 text-sm text-blue-700">
              {statusMessage}
            </div>
          )}

          {downloadAvailable && (
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-xl">
              <p className="text-sm text-green-700">
                Unlock process completed.
              </p>
              <button
                onClick={handleDownload}
                className="mt-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium"
              >
                Download Unlocked PDF
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}