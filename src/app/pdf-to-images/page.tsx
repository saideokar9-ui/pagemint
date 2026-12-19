'use client';

import React, { useState, useCallback, useRef } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import JSZip from 'jszip';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

type OutputFormat = 'png' | 'jpeg';
type Scale = 1 | 2 | 3;

interface PageThumbnail {
  pageNumber: number;
  preview: string;
  selected: boolean;
}

interface ConvertedImage {
  pageNumber: number;
  blob: Blob;
  filename: string;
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
  const [convertedImages, setConvertedImages] = useState<ConvertedImage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const generateAllThumbnails = async (targetFile: File, count: number): Promise<PageThumbnail[]> => {
    try {
      const arrayBuffer = await targetFile.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      const thumbnails: PageThumbnail[] = [];
      for (let i = 1; i <= count; i++) {
        try {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 0.35 });
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          canvas.height = viewport.height;
          canvas.width = viewport.width;

          let preview = '';
          if (context) {
            await page.render({ canvasContext: context, viewport }).promise;
            preview = canvas.toDataURL('image/jpeg', 0.7);
          }
          canvas.width = 0;
          canvas.height = 0;
          thumbnails.push({ pageNumber: i, preview, selected: true });
        } catch {
          thumbnails.push({ pageNumber: i, preview: '', selected: true });
        }
      }
      return thumbnails;
    } catch (err) {
      console.error('Thumbnail generation failed', err);
      return Array.from({ length: count }, (_, i) => ({
        pageNumber: i + 1,
        preview: '',
        selected: true,
      }));
    }
  };

  const validateAndLoadFile = async (targetFile: File): Promise<void> => {
    setError(null);
    setConvertedImages([]);
    setPageThumbnails([]);

    if (targetFile.size === 0) {
      setError('File is empty (0 bytes) and cannot be processed.');
      return;
    }

    try {
      const arrayBuffer = await targetFile.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const count = pdf.getPageCount();

      if (count === 0) {
        setError('The PDF contains no pages.');
        return;
      }

      setFile(targetFile);
      setPageCount(count);
      setFileSize(targetFile.size);
      setPageThumbnails(
        Array.from({ length: count }, (_, i) => ({
          pageNumber: i + 1,
          preview: '',
          selected: true,
        }))
      );

      const thumbnails = await generateAllThumbnails(targetFile, count);
      setPageThumbnails(thumbnails);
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

    const selectedPages = pageThumbnails
      .filter((t) => t.selected)
      .map((t) => t.pageNumber)
      .sort((a, b) => a - b);

    if (selectedPages.length === 0) {
      setError('Please select at least one page.');
      return;
    }

    setError(null);
    setIsConverting(true);
    setProgress(0);
    setConvertedImages([]);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      const baseName = file.name.replace(/\.pdf$/i, '') || 'pdf';
      const mimeType = outputFormat === 'png' ? 'image/png' : 'image/jpeg';
      const ext = outputFormat === 'png' ? 'png' : 'jpg';
      const results: ConvertedImage[] = [];

      for (let i = 0; i < selectedPages.length; i++) {
        const pageNum = selectedPages[i];
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Failed to create 2D canvas context.');
        }

        if (outputFormat === 'jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        await page.render({ canvasContext: ctx, viewport }).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error(`Failed to render page ${pageNum}`))),
            mimeType,
            outputFormat === 'jpeg' ? jpegQuality : undefined
          );
        });

        canvas.width = 0;
        canvas.height = 0;

        results.push({
          pageNumber: pageNum,
          blob,
          filename: `${baseName}-page-${pageNum}.${ext}`,
        });

        setProgress(Math.round(((i + 1) / selectedPages.length) * 100));
      }

      setConvertedImages(results);
      if (results.length === 1) {
        triggerDownload(results[0].blob, results[0].filename);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred during conversion.';
      setError(msg);
    } finally {
      setIsConverting(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (convertedImages.length === 0) return;
    if (convertedImages.length === 1) {
      triggerDownload(convertedImages[0].blob, convertedImages[0].filename);
      return;
    }

    const baseName = file?.name.replace(/\.pdf$/i, '') || 'pdf';
    const zip = new JSZip();
    convertedImages.forEach((img) => {
      zip.file(img.filename, img.blob);
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    triggerDownload(zipBlob, `${baseName}-images.zip`);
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
    setConvertedImages([]);
    setProgress(0);
    setIsConverting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const selectedCount = pageThumbnails.filter((t) => t.selected).length;

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">PDF to Images</h1>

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

          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">
                Pages ({selectedCount} of {pageCount} selected)
              </h2>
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

          <button
            onClick={handleConvert}
            disabled={isConverting || selectedCount === 0}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isConverting
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : selectedCount === 0
                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isConverting ? `Converting (${progress}%)` : 'Convert to Images'}
          </button>
        </div>
      )}

      {convertedImages.length > 0 && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-2">Conversion Complete!</h2>
          <p className="text-sm text-green-700 mb-4">
            {convertedImages.length} {outputFormat.toUpperCase()} image{convertedImages.length !== 1 ? 's' : ''} ready to download.
          </p>

          <button
            onClick={handleDownloadAllZip}
            className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium text-sm transition-colors mb-4"
          >
            {convertedImages.length > 1
              ? `Download All (${convertedImages.length} images as ZIP)`
              : 'Download Image'}
          </button>

          {convertedImages.length > 1 && (
            <div className="space-y-2 mt-3">
              {convertedImages.map((img) => (
                <div
                  key={img.pageNumber}
                  className="flex items-center justify-between p-3 bg-white rounded-lg border border-green-200"
                >
                  <span className="text-sm text-gray-800">
                    {img.filename} ({formatSize(img.blob.size)})
                  </span>
                  <button
                    onClick={() => triggerDownload(img.blob, img.filename)}
                    className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                  >
                    Download
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
