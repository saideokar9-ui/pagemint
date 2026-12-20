export function Footer() {
  return (
    <footer className="mt-12 border-t border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500">
      <div className="mx-auto max-w-5xl px-4 space-y-2">
        <p className="font-medium text-slate-700">PageMint — Free Offline PDF Tools (Zero Server Uploads)</p>
        <div className="flex flex-wrap justify-center gap-4 pt-1 text-slate-600">
          <a href="https://examresizer.saideokar9.workers.dev" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 font-medium">
            ExamSnap (Photo &amp; Signature Resizer)
          </a>
          <a href="https://bharatsahay.vercel.app" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 font-medium">
            BharatSahay (Govt Schemes)
          </a>
          <a href="https://calculatorin.in" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 font-medium">
            CalculatorIn
          </a>
        </div>
      </div>
    </footer>
  );
}
