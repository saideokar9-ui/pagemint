import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Merge PDF Offline — Combine PDFs Free (No Upload)",
  description:
    "Combine multiple PDF files into one directly in your browser. Offline, zero server uploads, no watermarks, and free.",
  alternates: { canonical: "/merge" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Merge PDF"
        heading="Merge PDF Files Offline — Private & Zero Uploads"
        summary="PageMint lets you combine multiple PDF documents into a single file directly inside your browser using local processing. Unlike cloud PDF sites, your files are not uploaded to any server—well-suited for contracts, IDs, bank statements, and confidential work documents."
        steps={[
          "Select or drag and drop two or more PDF files from your device.",
          "Reorder the files in the exact sequence you want them combined.",
          "Click Merge PDF and download the combined document instantly.",
        ]}
        faqs={[
          {
            question: "Are my PDF files uploaded to a server when merging?",
            answer:
              "No. Merging runs locally in your browser, so your files stay on your computer or phone.",
          },
          {
            question: "Is there a file size limit or watermark?",
            answer:
              "PageMint adds no watermarks and has no artificial paywalls. Large files are limited only by your device's browser memory.",
          },
          {
            question: "Does it work without an internet connection?",
            answer:
              "Yes. Once the page loads in your browser, you can turn off Wi-Fi and still merge PDFs offline.",
          },
        ]}
        relatedTools={[
          {
            href: "/split",
            title: "Split PDF",
            description: "Extract pages or divide a PDF locally.",
          },
          {
            href: "/compress",
            title: "Compress PDF",
            description: "Shrink PDF file size offline.",
          },
          {
            href: "/organize",
            title: "Organize PDF",
            description: "Reorder, rotate, or delete pages.",
          },
        ]}
      />
    </>
  );
}
