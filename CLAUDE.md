# PageMint Production Engineering Rules

## Core Principles
- **Privacy-First**: All processing MUST happen client-side. No data should be sent to a server for processing.
- **Clean-Room Development**: Zero copied code, branding, assets, or text from iLovePDF or any other site. All implementations must be original or use licensed open-source libraries.
- **Production Grade**: No mock functions, no placeholder buttons, no `// TODO`, no `alert()`. Every feature must be fully implemented.

## Technical Requirements
- **Web Workers**: All heavy PDF processing (merging, splitting, OCR, compression) must run inside dedicated Web Workers to keep the UI responsive.
- **Libraries**: Use real open-source libraries: `pdf-lib`, `pdfjs-dist`, `jszip`, `tesseract.js`.
- **Memory Management**: Call `URL.revokeObjectURL()` immediately after downloads or when resources are no longer needed to prevent memory leaks.
- **Robustness**: Handle edge cases for every tool:
  - Password-protected PDFs (prompt user or handle failure gracefully).
  - Corrupted files.
  - 0-byte uploads.
  - Duplicate filenames.
  - Large PDFs (>50 pages).

## Verification
- Every tool must be verified with `npm run build` and Playwright tests before being marked as complete.
