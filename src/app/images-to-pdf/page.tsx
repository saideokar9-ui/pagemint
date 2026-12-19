'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';

interface ImageFile {
  file: File;
  preview: string;
  width: number;
  height: number;
  size: number;
  id: string;
}

type PageSize = 'fit' | 'A4' | 'Letter';
type Orientation = 'auto' | 'portrait' | 'landscape';
type Margin = 'none' | 'small' | 'medium';

export default function ImagesToPdfPage() {
  const [images, setImages] = useState<ImageFile[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>('fit');
  const [orientation, setOrientation] = useState<Orientation>('auto');
  const [margin, setMargin] = useState<Margin>('none');
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);

  // Initialize Web Worker for image-to-PDF conversion
  useEffect(() => {
    if (typeof window !== 'undefined') {
      workerRef.current = new Worker(new URL('../../workers/imagesToPdf.worker.ts', import.meta.url));
      workerRef.current.onmessage = (event: MessageEvent) => {
        if (event.data.type === 'worker_ready') {
          console.log('Images to PDF worker ready');
        } else if (event.data.type === 'progress') {
          setProgress(Math.round(event.data.progress));
        } else if (event.data.type === 'success') {
          const blob = event.data.data as Blob;
          const url = URL.createObjectURL(blob);
          setResultUrl(url);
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

  // Revoke result URL on unmount or when replaced
  useEffect(() => {
    return () => {
      if (resultUrl) {
        try {
          URL.revokeObjectURL(resultUrl);
        } catch {
          // Ignore
        }
      }
    };
  }, [resultUrl]);

  // Revoke image preview URLs on unmount
  useEffect(() => {
    return () => {
      images.forEach((img) => {
        try {
          URL.revokeObjectURL(img.preview);
        } catch {
          // Ignore
        }
      });
    };
  }, [images]);

  const isValidImage = (file: File): boolean => {
    const type = file.type.toLowerCase();
    return (
      type === 'image/jpeg' ||
      type === 'image/jpg' ||
      type === 'image/png' ||
      type === 'image/webp'
    );
  };

  const createImageFile = (file: File): Promise<ImageFile | null> => {
    return new Promise((resolve) => {
      if (file.size === 0) {
        setError(`File "${file.name}" is empty (0 bytes).`);
        resolve(null);
        return;
      }

      if (!isValidImage(file)) {
        setError(`Unsupported file type: "${file.name}". Only JPG, PNG, and WebP are supported.`);
        resolve(null);
        return;
      }

      const preview = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        resolve({
          file,
          preview,
          width: img.naturalWidth,
          height: img.naturalHeight,
          size: file.size,
          id: Math.random().toString(36).substring(7),
        });
      };
      img.onerror = () => {
        setError(`Corrupted image: "${file.name}".`);
        URL.revokeObjectURL(preview);
        resolve(null);
      };
      img.src = preview;
    });
  };

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
        const files = Array.from(e.target.files);
        setError(null);
        const results = await Promise.all(files.map((f) => createImageFile(f)));
        const valid = results.filter((r): r is ImageFile => r !== null);
        setImages((prev) => [...prev, ...valid]);
      }
    },
    []
  );

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragActive(false);
      const files = Array.from(e.dataTransfer.files).filter((f) => isValidImage(f));
      if (files.length > 0) {
        setError(null);
        const results = await Promise.all(files.map((f) => createImageFile(f)));
        const valid = results.filter((r): r is ImageFile => r !== null);
        setImages((prev) => [...prev, ...valid]);
      }
    },
    []
  );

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

  const removeImage = (id: string) => {
    setImages((prev) => {
      const img = prev.find((i) => i.id === id);
      if (img) {
        try {
          URL.revokeObjectURL(img.preview);
        } catch {
          // Ignore
        }
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const moveImage = (id: string, direction: 'up' | 'down') => {
    setImages((prev) => {
      const index = prev.findIndex((i) => i.id === id);
      if (index === -1) return prev;
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;
      const newImages = [...prev];
      [newImages[index], newImages[newIndex]] = [newImages[newIndex], newImages[index]];
      return newImages;
    });
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const handleConvert = async () => {
    if (images.length === 0) {
      setError('Please upload at least one image.');
      return;
    }

    setError(null);
    setIsConverting(true);
    setProgress(0);

    try {
      if (!workerRef.current) {
        throw new Error('Web Worker not initialized');
      }

      const fileList = images.map((img) => img.file);

      workerRef.current.postMessage({
        type: 'convert',
        data: {
          files: fileList,
          pageSize,
          orientation,
          margin,
        },
      });
    } catch (err: any) {
      setError(err.message || 'An error occurred during conversion.');
      setIsConverting(false);
    }
  };

  const handleDownload = () => {
    if (!resultUrl) return;

    const a = document.createElement('a');
    a.href = resultUrl;
    a.download = 'images-to-pdf.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    setImages((prev) => {
      prev.forEach((img) => {
        try {
          URL.revokeObjectURL(img.preview);
        } catch {
          // Ignore
        }
      });
      return [];
    });
    setPageSize('fit');
    setOrientation('auto');
    setMargin('none');
    setError(null);
    setResultUrl(null);
    setProgress(0);
    setIsConverting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const optionClass = (active: boolean) =>
    `px-3 py-2 rounded border text-sm font-medium transition-colors ${
      active
        ? 'bg-blue-100 border-blue-500 text-blue-700'
        : 'bg-white border-gray-300 text-gray-700 hover:border-gray-400'
    }`;

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8">Images to PDF</h1>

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
          multiple
          accept=".jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={handleFileSelect}
        />
        <div className="text-gray-600">
          <p className="text-lg font-medium">Drag & drop images here</p>
          <p className="text-sm">or click to browse files</p>
          <p className="text-xs text-gray-400 mt-2">
            Supports JPG, PNG, and WebP
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg border border-red-200">
          {error}
        </div>
      )}

      {images.length > 0 && (
        <div className="mt-12">
          {/* Image Grid */}
          <div className="mb-6">
            <h2 className="text-xl font-semibold mb-4">Images ({images.length})</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
              {images.map((img, index) => (
                <div key={img.id} className="flex flex-col items-center">
                  <div className="relative w-40 h-40 rounded-lg border overflow-hidden flex-shrink-0 bg-gray-100">
                    <img
                      src={img.preview}
                      alt={img.file.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 left-2 bg-black bg-opacity-60 text-white text-xs px-2 py-0.5 rounded">
                      {index + 1}
                    </div>
                  </div>

                  <div className="flex gap-1 mt-2">
                    <button
                      onClick={() => moveImage(img.id, 'up')}
                      disabled={index === 0}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Move Up"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() => moveImage(img.id, 'down')}
                      disabled={index === images.length - 1}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-gray-100 text-gray-700 disabled:opacity-50 transition-colors"
                      title="Move Down"
                    >
                      ↓
                    </button>
                    <button
                      onClick={() => removeImage(img.id)}
                      className="px-2 py-1 rounded text-xs border border-gray-300 hover:bg-red-50 text-red-600 transition-colors"
                      title="Remove"
                    >
                      ×
                    </button>
                  </div>

                  <p className="text-xs text-gray-600 mt-1 text-center truncate" title={img.file.name}>
                    {img.file.name}
                  </p>
                  <p className="text-xs text-gray-500 text-center">
                    {img.width}×{img.height} • {formatSize(img.size)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Settings */}
          <div className="mb-6 p-4 bg-gray-50 rounded-xl border border-gray-200">
            <h2 className="text-lg font-semibold mb-4">Settings</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Page Size</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setPageSize('fit')}
                    className={optionClass(pageSize === 'fit')}
                  >
                    Fit to Image
                  </button>
                  <button
                    onClick={() => setPageSize('A4')}
                    className={optionClass(pageSize === 'A4')}
                  >
                    A4
                  </button>
                  <button
                    onClick={() => setPageSize('Letter')}
                    className={optionClass(pageSize === 'Letter')}
                  >
                    Letter
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Orientation</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setOrientation('auto')}
                    className={optionClass(orientation === 'auto')}
                  >
                    Auto
                  </button>
                  <button
                    onClick={() => setOrientation('portrait')}
                    className={optionClass(orientation === 'portrait')}
                  >
                    Portrait
                  </button>
                  <button
                    onClick={() => setOrientation('landscape')}
                    className={optionClass(orientation === 'landscape')}
                  >
                    Landscape
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Margin</label>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setMargin('none')}
                    className={optionClass(margin === 'none')}
                  >
                    None
                  </button>
                  <button
                    onClick={() => setMargin('small')}
                    className={optionClass(margin === 'small')}
                  >
                    Small
                  </button>
                  <button
                    onClick={() => setMargin('medium')}
                    className={optionClass(margin === 'medium')}
                  >
                    Medium
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Convert Button */}
          <button
            onClick={handleConvert}
            disabled={isConverting}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isConverting ? 'bg-gray-400 text-white cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isConverting ? `Converting (${progress}%)` : 'Convert to PDF'}
          </button>
        </div>
      )}

      {resultUrl && (
        <div className="mt-12 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-2">Conversion Complete!</h2>
          <p className="text-sm text-green-700 mb-4">
            Your PDF with {images.length} page{images.length !== 1 ? 's' : ''} is ready.
          </p>
          <button
            onClick={handleDownload}
            className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors"
          >
            Download PDF
          </button>
        </div>
      )}
    </div>
  );
}
