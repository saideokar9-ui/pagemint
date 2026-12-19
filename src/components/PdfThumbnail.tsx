'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';

if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

interface PdfThumbnailProps {
  file: File;
  pageNumber?: number;
  className?: string;
}

export function PdfThumbnail({ file, pageNumber = 1, className = "w-full h-full object-cover" }: PdfThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderPage = async () => {
      try {
        setLoading(true);
        const arrayBuffer = await file.arrayBuffer();
        loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdfDoc = await loadingTask.promise;
        const page = await pdfDoc.getPage(pageNumber);

        if (!isMounted || !canvasRef.current) return;

        const viewport = page.getViewport({ scale: 0.5 });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');

        if (!context) return;

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
          canvasContext: context,
          viewport: viewport,
        }).promise;

        if (isMounted) {
          setLoading(false);
        }
      } catch (err) {
        console.error("Error rendering PDF thumbnail:", err);
        if (isMounted) {
          setError(true);
          setLoading(false);
        }
      }
    };

    renderPage();

    return () => {
      isMounted = false;
      if (loadingTask) {
        try {
          loadingTask.destroy();
        } catch (e) {
        }
      }
    };
  }, [file, pageNumber]);

  if (error) {
    return <div className="flex items-center justify-center text-xs text-neutral-500 bg-neutral-800 h-full w-full">PDF</div>;
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-neutral-900">
      <canvas ref={canvasRef} className={`${className} ${loading ? 'opacity-0' : 'opacity-100'} transition-opacity`} />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-neutral-800/50 animate-pulse">
          <div className="w-3 h-3 rounded-full bg-neutral-600" />
        </div>
      )}
    </div>
  );
}
