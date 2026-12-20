import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Split PDF Offline — Extract Pages Free (No Upload)",
  description:
    "Split a PDF into separate files or extract specific page ranges directly in your browser. Private, fast, and zero server uploads.",
  alternates: { canonical: "/split" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Split PDF"
        heading="Split PDF Pages Offline Without Uploading"
        summary="Extract individual pages or break large PDFs into smaller documents directly in your browser. Everything happens locally on your device so sensitive documents stay private."
        steps={[
          "Choose or drag your PDF file into the tool above.",
          "Select the exact page numbers or ranges you want to extract.",
          "Download your newly split PDF files immediately.",
        ]}
        faqs={[
          {
            question: "Can I extract just a few pages from a large PDF?",
            answer:
              "Yes. Enter the specific page range or individual pages you need and download them as a clean new PDF.",
          },
          {
            question: "Is PageMint safe for confidential PDFs?",
            answer:
              "Yes. Because processing is client-side in your browser, no copy of your PDF is sent to or stored on a server.",
          },
        ]}
        relatedTools={[
          {
            href: "/merge",
            title: "Merge PDF",
            description: "Combine multiple PDFs into one.",
          },
          {
            href: "/organize",
            title: "Organize PDF",
            description: "Reorder or remove unwanted pages.",
          },
          {
            href: "/compress",
            title: "Compress PDF",
            description: "Reduce PDF size in your browser.",
          },
        ]}
      />
    </>
  );
}
