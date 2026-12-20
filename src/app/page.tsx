import Link from "next/link";

const tools = [
  { href: "/merge", title: "Merge PDF", desc: "Combine multiple PDFs into one", color: "text-teal-600 bg-teal-50", icon: "⧉" },
  { href: "/split", title: "Split PDF", desc: "Extract pages into separate files", color: "text-indigo-600 bg-indigo-50", icon: "✂" },
  { href: "/compress", title: "Compress PDF", desc: "Reduce file size locally", color: "text-amber-600 bg-amber-50", icon: "⤡" },
  { href: "/rotate", title: "Rotate PDF", desc: "Rotate pages permanently", color: "text-rose-600 bg-rose-50", icon: "↻" },
  { href: "/protect", title: "Protect PDF", desc: "Add password encryption", color: "text-emerald-600 bg-emerald-50", icon: "🛡" },
  { href: "/pdf-to-word", title: "PDF to Word", desc: "Convert PDF to editable DOCX", color: "text-sky-600 bg-sky-50", icon: "W" },
  { href: "/crop", title: "Crop PDF", desc: "Trim page margins", color: "text-violet-600 bg-violet-50", icon: "⌌" },
  { href: "/organize", title: "Organize PDF", desc: "Reorder and delete pages", color: "text-orange-600 bg-orange-50", icon: "▤" },
  { href: "/images-to-pdf", title: "Images to PDF", desc: "Convert JPG/PNG to PDF", color: "text-pink-600 bg-pink-50", icon: "▧" },
  { href: "/pdf-to-images", title: "PDF to Images", desc: "Export pages as PNG/JPG", color: "text-green-600 bg-green-50", icon: "◩" },
  { href: "/unlock", title: "Unlock PDF", desc: "Remove password restriction", color: "text-emerald-700 bg-emerald-50", icon: "🔓" },
  { href: "/metadata", title: "Edit Metadata", desc: "Edit document properties", color: "text-blue-600 bg-blue-50", icon: "✎" },
  { href: "/page-numbers", title: "Page Numbers", desc: "Add page numbering", color: "text-yellow-700 bg-yellow-50", icon: "#" },
  { href: "/watermark", title: "Watermark PDF", desc: "Stamp text watermark", color: "text-red-600 bg-red-50", icon: "⊞" },
  { href: "/pdf-to-winword", title: "PDF to WinWord", desc: "Export to Word format", color: "text-teal-700 bg-teal-50", icon: "📄" },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#fafafa] text-zinc-900">
      {/* Top Navbar */}
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-zinc-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-sm font-extrabold text-white shadow-sm">
              P
            </span>
            <span className="text-lg">PageMint PDF</span>
          </Link>
          <nav className="flex items-center gap-6 text-sm font-medium text-zinc-600">
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-block">
              100% Offline • Zero Uploads
            </span>
            <a
              href="https://github.com/saideokar9-ui/pagemint"
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-zinc-900"
            >
              GitHub
            </a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-950 sm:text-5xl">
            PageMint PDF
          </h1>
          <p className="mt-3 text-lg text-zinc-600">
            15 Free Offline PDF Tools — Zero Uploads
          </p>
          <div className="mt-4 inline-flex items-center rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 shadow-sm">
            100% Client-Side • Private • No Watermarks
          </div>
        </div>

        {/* Tool Card Grid */}
        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {tools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="group rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
            >
              <div
                className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold ${tool.color}`}
              >
                {tool.icon}
              </div>
              <h2 className="text-base font-bold text-zinc-900 group-hover:text-emerald-700">
                {tool.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                {tool.desc}
              </p>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
