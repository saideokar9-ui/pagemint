import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Organize PDF Pages Offline — Reorder & Delete (No Upload)",
  description:
    "Drag to reorder, rotate, or delete PDF pages right in your browser. Private client-side PDF organizer.",
  alternates: { canonical: "/organize" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Organize PDF"
        heading="Organize, Reorder & Delete PDF Pages Offline"
        summary="Rearrange pages, remove blanks, and clean up multi-page PDF documents right inside your browser with zero server uploads."
        steps={[
          "Upload or drag your PDF from your device into the browser tool.",
          "Reorder pages or delete any pages you do not need.",
          "Export and download your reorganized PDF instantly.",
        ]}
        faqs={[
          {
            question: "Does organizing a PDF upload it online?",
            answer:
              "No. All page reordering and deletion happen locally on your device.",
          },
          {
            question: "Can I combine this with Merge PDF?",
            answer:
              "Yes. Merge multiple PDFs first, then use Organize PDF to fine-tune the final page order.",
          },
        ]}
        relatedTools={[
          { href: "/merge", title: "Merge PDF", description: "Combine multiple PDFs into one." },
          { href: "/split", title: "Split PDF", description: "Extract specific page ranges." },
          { href: "/rotate", title: "Rotate PDF", description: "Fix sideways or upside-down pages." },
        ]}
      />
    </>
  );
}
