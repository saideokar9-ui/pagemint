import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "PDF to Word Converter Offline — Free DOCX (No Upload)",
  description:
    "Convert PDF documents to editable Word format directly in your browser. Your files stay on your device.",
  alternates: { canonical: "/pdf-to-word" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="PDF to Word"
        heading="Convert PDF to Word (DOCX) Offline & Privately"
        summary="Turn static PDF documents into editable Word files directly inside your browser—no cloud uploads, no account required, and free to use."
        steps={[
          "Select the PDF file from your computer or phone.",
          "Start the client-side PDF to Word conversion.",
          "Download your editable DOCX file right away.",
        ]}
        faqs={[
          {
            question: "Are my PDFs safe to convert here?",
            answer:
              "Yes. All processing happens locally inside your browser so your documents stay private.",
          },
          {
            question: "Is PDF to Word free on PageMint?",
            answer:
              "Yes. There are no paywalls or watermarks.",
          },
        ]}
        relatedTools={[
          { href: "/pdf-to-winword", title: "PDF to WinWord", description: "Word-compatible offline export." },
          { href: "/pdf-to-images", title: "PDF to Images", description: "Export PDF pages as images." },
          { href: "/merge", title: "Merge PDF", description: "Combine multiple PDFs into one." },
        ]}
      />
    </>
  );
}
