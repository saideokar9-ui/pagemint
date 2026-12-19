"use client";

import React from 'react';
import { ToolWorkspace } from '@/components/ToolWorkspace';
import { PdfThumbnail } from '@/components/PdfThumbnail';

export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100 p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-12">
        <header className="flex items-center justify-between border-b border-neutral-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center font-bold text-xl text-white shadow-lg shadow-emerald-600/20">
              P
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white">PageMint</span>
              <span className="block text-xs text-neutral-400">Privacy-First Client-Side PDF Suite</span>
            </div>
          </div>
          <div className="text-xs px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
            100% Client-Side
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Merge PDF Card */}
          <a href="/merge" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Merge PDF</h3>
                <p className="text-sm text-neutral-400">Combine multiple PDFs into one</p>
              </div>
            </div>
          </a>

          {/* Split PDF Card */}
          <a href="/split" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Split PDF</h3>
                <p className="text-sm text-neutral-400">Extract pages from a PDF</p>
              </div>
            </div>
          </a>

          {/* Rotate PDF Card */}
          <a href="/rotate" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Rotate PDF</h3>
                <p className="text-sm text-neutral-400">Rotate pages in a PDF</p>
              </div>
            </div>
          </a>

          {/* Organize PDF Card */}
          <a href="/organize" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Organize PDF</h3>
                <p className="text-sm text-neutral-400">Reorder, delete, and rotate pages</p>
              </div>
            </div>
          </a>

          {/* Compress PDF Card */}
          <a href="/compress" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Compress PDF</h3>
                <p className="text-sm text-neutral-400">Reduce PDF file size</p>
              </div>
            </div>
          </a>

          {/* Images to PDF Card */}
          <a href="/images-to-pdf" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Images to PDF</h3>
                <p className="text-sm text-neutral-400">Convert images to PDF</p>
              </div>
            </div>
          </a>

          {/* PDF to Images Card */}
          <a href="/pdf-to-images" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z M9 10h.01M15 10h.01M12 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">PDF to Images</h3>
                <p className="text-sm text-neutral-400">Convert PDF pages to images</p>
              </div>
            </div>
          </a>


          {/* PDF to Word Card */}
          <a href="/pdf-to-word" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">PDF to Word</h3>
                <p className="text-sm text-neutral-400">Convert PDF to editable .docx (WinWord)</p>
              </div>
            </div>
          </a>

          {/* Watermark PDF Card */}
          <a href="/watermark" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7a2 2 0 010-2.828l7-7A1.994 1.994 0 019 3M5 13H5a1 1 0 011-1h2a1 1 0 011 1v1a1 1 0 01-1 1H5zM9 15h.01M9 18h.01" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Watermark PDF</h3>
                <p className="text-sm text-neutral-400">Add text watermarks to PDFs</p>
              </div>
            </div>
          </a>

          {/* Page Numbers Card */}
          <a href="/page-numbers" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Page Numbers</h3>
                <p className="text-sm text-neutral-400">Add page numbers to PDFs</p>
              </div>
            </div>
          </a>

          {/* Crop PDF Card */}
          <a href="/crop" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7V5a1 1 0 011-1h2M15 4h2a1 1 0 011 1v2m6 8v2a1 1 0 01-1 1h-2M9 20H7a1 1 0 01-1-1v-2M4 12h16" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Crop PDF</h3>
                <p className="text-sm text-neutral-400">Trim margins from PDF pages</p>
              </div>
            </div>
          </a>

          {/* Metadata Editor Card */}
          <a href="/metadata" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7V5a1 1 0 011-1h2M15 4h2a1 1 0 011 1v2m6 8v2a1 1 0 01-1 1h-2M9 20H7a1 1 0 01-1-1v-2M4 12h16" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Metadata Editor</h3>
                <p className="text-sm text-neutral-400">Edit PDF metadata fields</p>
              </div>
            </div>
          </a>

          {/* Protect PDF Card */}
          <a href="/protect" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7a2 2 0 010-2.828l7-7A1.994 1.994 0 019 3M5 13H5a1 1 0 011-1h2a1 1 0 011 1v1a1 1 0 01-1 1H5zM9 15h.01M9 18h.01" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Protect PDF</h3>
                <p className="text-sm text-neutral-400">Add password protection to PDFs</p>
              </div>
            </div>
          </a>

          {/* Unlock PDF Card */}
          <a href="/unlock" className="group block p-6 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-emerald-500 transition-colors">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-emerald-600 flex items-center justify-center text-white text-xl font-bold">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.248a2.25 2.25 0 013.182 0L18 14m-5-3a2.25 2.25 0 01-3.182 0L9 11m3.5 3.5a2.25 2.25 0 013.182 0L15 15m3.5 3.5a2.25 2.25 0 003.182 0L19 19" />
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-white">Unlock PDF</h3>
                <p className="text-sm text-neutral-400">Remove password protection from PDFs</p>
              </div>
            </div>
          </a>

          {/* Tool Workspace */}
          <div className="md:col-span-2">
            <ToolWorkspace
              title="PDF Tool Workspace Foundation"
              description="Drag and drop PDFs to test the shared foundation layout, Web Worker runner, and off-main-thread thumbnail rendering."
              onProcess={async (files, options) => {
                console.log(`Demo process triggered with ${files.length} file(s).`);
              }}
              isProcessing={false}
              progress={0}
              statusMessage="Ready"
              resultUrl={null}
              renderThumbnail={file => <PdfThumbnail file={file.file} />}
              optionsContent={
                <div className="space-y-4">
                  <p className="text-sm text-neutral-400">
                    This foundation includes the multi-file workspace layout, options sidebar, Web Worker task runner, and real `pdfjs-dist` thumbnail rendering.
                  </p>
                </div>
              }
            />
          </div>
        </div>
      </div>
    </main>
  );
}
