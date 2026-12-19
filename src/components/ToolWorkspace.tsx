'use client';

import React, { useState, useRef, useCallback } from 'react';
import {
  Upload, FileText, X, Download, RefreshCw,
  AlertCircle, CheckCircle2, Play, Sliders
} from 'lucide-react';

export interface UploadedFile {
  id: string;
  file: File;
  name: string;
  size: number;
  thumbnailUrl?: string;
  pageCount?: number;
  passwordProtected?: boolean;
}

interface ToolWorkspaceProps {
  title: string;
  description: string;
  acceptedFileTypes?: string;
  maxFiles?: number;
  onProcess: (files: UploadedFile[], options: Record<string, any>) => Promise<void>;
  isProcessing: boolean;
  progress: number;
  statusMessage: string;
  resultUrl: string | null;
  resultFileName?: string;
  optionsContent?: React.ReactNode;
  optionsState?: Record<string, any>;
  onOptionsChange?: (key: string, value: any) => void;
  onCancel?: () => void;
  renderThumbnail?: (file: UploadedFile) => React.ReactNode;
}

export function ToolWorkspace({
  title,
  description,
  acceptedFileTypes = ".pdf,application/pdf",
  maxFiles = 50,
  onProcess,
  isProcessing,
  progress,
  statusMessage,
  resultUrl,
  resultFileName = "pagemint-result.pdf",
  optionsContent,
  optionsState = {},
  onOptionsChange,
  onCancel,
  renderThumbnail,
}: ToolWorkspaceProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesAdded = useCallback((incomingFiles: FileList | File[]) => {
    setError(null);
    const newFiles: UploadedFile[] = [];
    const fileArray = Array.from(incomingFiles);

    for (const f of fileArray) {
      if (f.size === 0) {
        setError(`File "${f.name}" is 0 bytes and cannot be processed.`);
        continue;
      }
      if (!f.type.includes('pdf') && !f.name.toLowerCase().endsWith('.pdf')) {
        setError(`File "${f.name}" is not a valid PDF file.`);
        continue;
      }
      let uniqueName = f.name;
      const existingNames = new Set(files.map(x => x.name));
      if (existingNames.has(uniqueName)) {
        const ext = uniqueName.split('.').pop() || 'pdf';
        const base = uniqueName.substring(0, uniqueName.lastIndexOf('.'));
        uniqueName = `${base}-${Date.now().toString().slice(-4)}.${ext}`;
      }

      newFiles.push({
        id: Math.random().toString(36).substring(2, 9),
        file: f,
        name: uniqueName,
        size: f.size,
      });
    }

    if (files.length + newFiles.length > maxFiles) {
      setError(`Maximum ${maxFiles} files allowed.`);
      return;
    }

    if (newFiles.length > 0) {
      setFiles(prev => [...prev, ...newFiles]);
    }
  }, [files, maxFiles]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  if (resultUrl) {
    return (
      <div className="max-w-4xl mx-auto p-8 rounded-2xl bg-neutral-900/80 border border-neutral-800 shadow-2xl backdrop-blur-xl text-center">
        <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6 text-emerald-400">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-semibold text-white mb-2">Processing Complete!</h2>
        <p className="text-neutral-400 mb-8">Your file is ready for secure download.</p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href={resultUrl}
            download={resultFileName}
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
          >
            <Download className="w-5 h-5" /> Download Result
          </a>
          <button
            onClick={() => {
              if (resultUrl) URL.revokeObjectURL(resultUrl);
              setFiles([]);
              window.location.reload();
            }}
            className="px-6 py-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-medium flex items-center gap-2 transition-all"
          >
            <RefreshCw className="w-4 h-4" /> Process Another File
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold text-white tracking-tight">{title}</h1>
          <p className="text-neutral-400">{description}</p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="text-sm">{error}</span>
            <button onClick={() => setError(null)} className="ml-auto text-neutral-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {files.length === 0 ? (
          <div
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-12 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[320px] ${
              dragOver
                ? 'border-emerald-500 bg-emerald-500/5'
                : 'border-neutral-800 hover:border-neutral-700 bg-neutral-900/40 hover:bg-neutral-900/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={acceptedFileTypes}
              className="hidden"
              onChange={e => e.target.files && handleFilesAdded(e.target.files)}
            />
            <div className="w-16 h-16 rounded-2xl bg-neutral-800 border border-neutral-700/50 flex items-center justify-center text-neutral-300 mb-4 shadow-inner">
              <Upload className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-medium text-white mb-1">Drag & drop your PDF here</h3>
            <p className="text-sm text-neutral-400 mb-6">or click to browse from your device</p>
            <span className="px-4 py-2 rounded-xl bg-neutral-800/80 text-xs text-neutral-300 border border-neutral-700/50 font-medium">
              100% Client-Side Privacy
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-neutral-300">
                Selected Files ({files.length})
              </span>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
              >
                + Add more files
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={acceptedFileTypes}
                className="hidden"
                onChange={e => e.target.files && handleFilesAdded(e.target.files)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[480px] overflow-y-auto pr-2">
              {files.map(f => (
                <div
                  key={f.id}
                  className="group relative p-4 rounded-2xl bg-neutral-900/80 border border-neutral-800 hover:border-neutral-700 flex items-center gap-4 transition-all"
                >
                  <div className="w-12 h-16 rounded-lg bg-neutral-800 border border-neutral-700 flex items-center justify-center text-neutral-400 shrink-0 overflow-hidden">
                    {renderThumbnail ? renderThumbnail(f) : <FileText className="w-6 h-6" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{f.name}</p>
                    <p className="text-xs text-neutral-400">{formatSize(f.size)}</p>
                  </div>
                  <button
                    onClick={() => removeFile(f.id)}
                    className="p-2 rounded-lg bg-neutral-800/50 hover:bg-red-500/20 text-neutral-400 hover:text-red-400 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-6">
        <div className="p-6 rounded-3xl bg-neutral-900/80 border border-neutral-800 space-y-6 sticky top-6">
          <div className="flex items-center gap-2 text-white font-semibold">
            <Sliders className="w-5 h-5 text-emerald-400" />
            <h2>Tool Options</h2>
          </div>

          <hr className="border-neutral-800" />

          {optionsContent || (
            <p className="text-sm text-neutral-400">No extra options required for this tool.</p>
          )}

          <hr className="border-neutral-800" />

          {isProcessing ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-neutral-400">
                  <span>{statusMessage}</span>
                  <span>{Math.round(progress)}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
              {onCancel && (
                <button
                  onClick={onCancel}
                  className="w-full py-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 font-medium text-sm transition-colors border border-red-500/20"
                >
                  Cancel Processing
                </button>
              )}
            </div>
          ) : (
            <button
              disabled={files.length === 0}
              onClick={() => onProcess(files, optionsState)}
              className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:hover:bg-emerald-600 text-white font-medium flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              <Play className="w-5 h-5 fill-current" /> Process PDF
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
