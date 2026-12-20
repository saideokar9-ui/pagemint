import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Images to PDF Converter Offline — JPG & PNG (No Upload)",
  description:
    "Combine JPG, PNG, and other images into a single PDF directly in your browser. Files never leave your device.",
  alternates: { canonical: "/images-to-pdf" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Images to PDF"
        heading="Convert JPG & PNG Images to PDF Offline"
        summary="Bundle photos, receipts, notes, and scanned images into a single clean PDF document directly inside your browser without uploading anything to a server."
        steps={[
          "Select or drag one or more JPG or PNG images from your device.",
          "Arrange them in the order you want them to appear.",
          "Generate and download your combined PDF file immediately.",
        ]}
        faqs={[
          {
            question: "Is there a watermark on the generated PDF?",
            answer:
              "No. PageMint creates clean PDFs with no watermarks or forced signups.",
          },
          {
            question: "Can I convert private ID photos or receipts?",
            answer:
              "Yes. Since conversion happens locally in your browser, your images stay on your device.",
          },
        ]}
        relatedTools={[
          { href: "/pdf-to-images", title: "PDF to Images", description: "Export PDF pages as PNG or JPG." },
          { href: "/merge", title: "Merge PDF", description: "Combine multiple PDFs into one." },
          { href: "/compress", title: "Compress PDF", description: "Shrink PDF file size offline." },
        ]}
      />
    </>
  );
}
