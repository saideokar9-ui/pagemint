'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

type CompressionLevel = 'low' | 'balanced' | 'strong';

interface CompressionResult {
  blob: Blob;
  originalSize: number;
  compressedSize: number;
  percentSaved: number;
}

export default function CompressPDFPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [compressionLevel, setCompressionLevel] = useState<CompressionLevel>('balanced');
  const [isCompressing, setIsCompressing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompressionResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Initialize Web Worker for lossless PDF compression
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/compress.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Compress worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          handleCompressComplete(event.data.data as CompressionResult);
        } else if (event.data.type === 'error') {
          setError(event.data.error || 'Compress failed');
          setIsCompressing(false);
          setProgress(0);
        }
      };
      workerRef.current.onerror = (err) => {
        console.error('Worker error:', err);
        setError('Worker failed to initialize');
        setIsCompressing(false);
      };
    }

    return () => {
      if (workerRef.current) workerRef.current.terminate();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (thumbnailUrl) {
        try {
          URL.revokeObjectURL(thumbnailUrl);
        } catch {
          // Data URLs can't be revoked, ignore
        }
      }
    };
  }, [thumbnailUrl]);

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

  const validateAndLoadFile = async (file: File): Promise<void> => {
    setError(null);
    setResult(null);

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

      const preview = await generateThumbnail(file);
      setThumbnailUrl(preview);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : '';
      if (
        errorMessage.includes('password') ||
        errorMessage.includes('encrypted') ||
        errorMessage.includes('decrypt')
      ) {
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

  const levelDescriptions: Record<CompressionLevel, string> = {
    low: 'Low / Lossless — removes metadata and optimizes without changing content',
    balanced: 'Balanced — compresses page images for a good size/quality tradeoff',
    strong: 'Strong — maximum compression, may reduce image quality more',
  };

  const levelLabels: Record<CompressionLevel, string> = {
    low: 'Low',
    balanced: 'Balanced',
    strong: 'Strong',
  };

  const buttonClass = (level: CompressionLevel) => {
    if (compressionLevel === level) {
      return 'p-4 rounded-lg border border-blue-500 bg-blue-100 text-blue-700';
    }
    return 'p-4 rounded-lg border border-gray-300 bg-white text-gray-700 hover:border-gray-400';
  };

  // Main-thread canvas compression for Balanced & Strong (avoids Worker DOM errors)
  const compressOnMainThread = async (
    targetFile: File,
    level: 'balanced' | 'strong'
  ): Promise<CompressionResult> => {
    const originalSize = targetFile.size;
    const pdfBytes = await targetFile.arrayBuffer();
    setProgress(10);

    // Lossless baseline first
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

    const scale = level === 'balanced' ? 1.25 : 1.0;
    const jpegQuality = level === 'balanced' ? 0.68 : 0.42;

    const loadingTask = pdfjs.getDocument({ data: pdfBytes.slice(0) });
    const srcPdf = await loadingTask.promise;
    const totalPages = srcPdf.numPages;

    const rebuiltPdf = await PDFDocument.create();

    for (let i = 1; i <= totalPages; i++) {
      const page = await srcPdf.getPage(i);
      const origViewport = page.getViewport({ scale: 1.0 });
      const renderViewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(renderViewport.width));
      canvas.height = Math.max(1, Math.round(renderViewport.height));

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Failed to create 2D canvas context.');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;

      const jpegBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Canvas JPEG encoding failed'))),
          'image/jpeg',
          jpegQuality
        );
      });

      const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
      const embeddedImg = await rebuiltPdf.embedJpg(jpegBytes);

      const newPage = rebuiltPdf.addPage([origViewport.width, origViewport.height]);
      newPage.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width: origViewport.width,
        height: origViewport.height,
      });

      // Clean up canvas memory
      canvas.width = 0;
      canvas.height = 0;

      setProgress(10 + Math.round((i / totalPages) * 85));
    }

    const rasterizedBytes = await rebuiltPdf.save({
      useObjectStreams: true,
      addDefaultPage: false,
    });

    if (rasterizedBytes.length < bestBytes.length) {
      bestBytes = rasterizedBytes;
    }

    const compressedSize = bestBytes.length;
    const percentSaved =
      originalSize > 0
        ? Math.max(0, Math.round(((originalSize - compressedSize) / originalSize) * 100))
        : 0;

    setProgress(100);

    return {
      blob: new Blob([new Uint8Array(bestBytes)], { type: 'application/pdf' }),
      originalSize,
      compressedSize,
      percentSaved,
    };
  };

  const handleCompress = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    setError(null);
    setIsCompressing(true);
    setProgress(0);
    setResult(null);

    try {
      if (compressionLevel === 'balanced' || compressionLevel === 'strong') {
        const compressionResult = await compressOnMainThread(file, compressionLevel);
        handleCompressComplete(compressionResult);
        return;
      }

      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      workerRef.current.postMessage({
        type: 'compress',
        data: {
          file,
          level: compressionLevel,
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred during compression.';
      setError(msg);
      setIsCompressing(false);
    }
  };

  const handleCompressComplete = (compressionResult: CompressionResult) => {
    setResult(compressionResult);
    setIsCompressing(false);
  };

  const handleDownload = () => {
    if (!result || !file) return;

    const url = URL.createObjectURL(result.blob);
    const a = document.createElement('a');
    a.href = url;
    const baseName = file.name.replace(/\.pdf$/i, '');
    a.download = `${baseName}-compressed.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setFileSize(0);
    setThumbnailUrl(null);
    setCompressionLevel('balanced');
    setError(null);
    setResult(null);
    setProgress(0);
    setIsCompressing(false);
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
      <h1 className="text-3xl font-bold mb-8">Compress PDF</h1>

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

      {file ? (
        <div className="mt-12">
          {/* File Info */}
          <div className="mb-6 p-4 bg-white border rounded-xl shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-20 bg-gray-100 rounded border overflow-hidden flex-shrink-0">
                {thumbnailUrl ? (
                  <img src={thumbnailUrl} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                    PDF
                  </div>
                )}
              </div>
              <div>
                <p className="font-medium text-gray-900">{file.name}</p>
                <p className="text-sm text-gray-500">
                  {pageCount} page{pageCount !== 1 ? 's' : ''} • {formatSize(fileSize)}
                </p>
              </div>
            </div>
            <button
              onClick={handleReset}
              className="text-red-500 hover:text-red-700 text-sm font-medium"
            >
              Change file
            </button>
          </div>

          {/* Compression Level Selector */}
          <div className="mb-6">
            <h2 className="text-lg font-semibold mb-3">Compression Level</h2>
            <div className="grid grid-cols-3 gap-3">
              {(['low', 'balanced', 'strong'] as CompressionLevel[]).map((level) => (
                <button
                  key={level}
                  onClick={() => setCompressionLevel(level)}
                  className={buttonClass(level)}
                >
                  <div className="font-medium text-sm">{levelLabels[level]}</div>
                  <div className="text-xs text-gray-500">{levelDescriptions[level]}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Compress Button */}
          <button
            onClick={handleCompress}
            disabled={isCompressing}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isCompressing ? 'bg-gray-400 text-white cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isCompressing ? `Compressing (${progress}%)` : 'Compress PDF'}
          </button>
        </div>
      ) : null}

      {result && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-4">
            Compression Complete!
          </h2>
          <div className="space-y-3">
            <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-200">
              <span className="text-sm text-gray-600">Original Size</span>
              <span className="text-sm font-medium text-gray-900">
                {formatSize(result.originalSize)}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-200">
              <span className="text-sm text-gray-600">Compressed Size</span>
              <span className="text-sm font-medium text-gray-900">
                {formatSize(result.compressedSize)}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-green-200 bg-green-50">
              <span className="text-sm font-medium text-green-800">Space Saved</span>
              <span className="text-sm font-bold text-green-800">
                {result.percentSaved}%
              </span>
            </div>
          </div>
          {result.percentSaved <= 0 && (
            <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200 text-sm text-blue-800">
              This file is already well-optimized and did not shrink further.
            </div>
          )}
          <button
            onClick={handleDownload}
            className="mt-6 px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download Compressed PDF
          </button>
        </div>
      )}
    </div>
  );
}
