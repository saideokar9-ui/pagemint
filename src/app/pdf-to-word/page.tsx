'use client';

import React, { useState, useCallback, useRef } from 'react';
import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface ConversionResult {
  blob: Blob;
  filename: string;
  pageCount: number;
  wordCount: number;
}

export default function PdfToWordPage() {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fileSize, setFileSize] = useState(0);
  const [includePageHeadings, setIncludePageHeadings] = useState(true);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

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

  const validateAndLoadFile = async (targetFile: File) => {
    setError(null);
    setResult(null);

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
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('password') || msg.includes('encrypted') || msg.includes('decrypt')) {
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

  const handleConvert = async () => {
    if (!file) {
      setError('Please upload a PDF file first.');
      return;
    }

    setError(null);
    setIsConverting(true);
    setProgress(5);
    setResult(null);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const totalPages = pdf.numPages;

      const children: Paragraph[] = [];
      let totalWords = 0;

      for (let i = 1; i <= totalPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();

        if (includePageHeadings) {
          children.push(
            new Paragraph({
              text: `Page ${i}`,
              heading: HeadingLevel.HEADING_2,
              pageBreakBefore: i > 1,
              spacing: { after: 160 },
            })
          );
        } else if (i > 1) {
          children.push(
            new Paragraph({
              text: '',
              pageBreakBefore: true,
            })
          );
        }

        // Group PDF text items by approximate Y position to preserve line structure
        const lines = new Map<number, { x: number; str: string }[]>();
        for (const item of textContent.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const y = Math.round(item.transform[5] / 4) * 4;
          const x = item.transform[4];
          if (!lines.has(y)) lines.set(y, []);
          lines.get(y)!.push({ x, str: item.str });
        }

        const sortedY = Array.from(lines.keys()).sort((a, b) => b - a);
        for (const y of sortedY) {
          const lineItems = lines.get(y)!.sort((a, b) => a.x - b.x);
          const lineText = lineItems.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim();
          if (lineText) {
            totalWords += lineText.split(/\s+/).length;
            children.push(
              new Paragraph({
                children: [new TextRun({ text: lineText, size: 22 })],
                spacing: { after: 100 },
              })
            );
          }
        }

        setProgress(5 + Math.round((i / totalPages) * 85));
      }

      if (totalWords === 0) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: 'No selectable text was found in this PDF. It may be a scanned/image-only document.',
                italics: true,
              }),
            ],
          })
        );
      }

      const doc = new Document({
        sections: [{ children }],
      });

      const blob = await Packer.toBlob(doc);
      const baseName = file.name.replace(/\.pdf$/i, '') || 'document';
      const filename = `${baseName}.docx`;

      setProgress(100);
      setResult({ blob, filename, pageCount: totalPages, wordCount: totalWords });
      triggerDownload(blob, filename);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Conversion failed.';
      setError(msg);
    } finally {
      setIsConverting(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setFileSize(0);
    setError(null);
    setResult(null);
    setProgress(0);
    setIsConverting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-2">PDF to Word (.docx)</h1>
      <p className="text-gray-600 mb-8">
        Convert your PDF into an editable Microsoft Word (WinWord) document directly in your browser.
      </p>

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
        <div className="mt-10">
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

          <label className="mb-6 flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includePageHeadings}
              onChange={(e) => setIncludePageHeadings(e.target.checked)}
              className="rounded border-gray-300"
            />
            Include &quot;Page X&quot; headings between pages
          </label>

          <button
            onClick={handleConvert}
            disabled={isConverting}
            className={`w-full py-4 rounded-xl font-medium transition-colors
              ${isConverting
                ? 'bg-gray-400 text-white cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20'}`}
          >
            {isConverting ? `Converting (${progress}%)` : 'Convert to Word (.docx)'}
          </button>
        </div>
      )}

      {result && (
        <div className="mt-10 p-6 bg-green-50 border border-green-200 rounded-xl">
          <h2 className="text-xl font-semibold text-green-800 mb-2">Conversion Complete!</h2>
          <p className="text-sm text-green-700 mb-4">
            Extracted ~{result.wordCount} words across {result.pageCount} page
            {result.pageCount !== 1 ? 's' : ''} ({formatSize(result.blob.size)}).
          </p>
          <button
            onClick={() => triggerDownload(result.blob, result.filename)}
            className="px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium text-sm transition-colors"
          >
            Download {result.filename}
          </button>
        </div>
      )}
    </div>
  );
}
