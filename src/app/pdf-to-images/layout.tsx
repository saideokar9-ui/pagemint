import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "PDF to Images Converter Offline — Export PNG/JPG",
  description:
    "Convert PDF pages into high-quality PNG or JPG images directly in your browser. Free, fast, and private.",
  alternates: { canonical: "/pdf-to-images" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="PDF to Images"
        heading="Convert PDF Pages to PNG or JPG Offline"
        summary="Turn PDF pages into crisp image files locally in your browser—great for presentations, social media, and quick sharing without uploading your PDF."
        steps={[
          "Select your PDF file from your device.",
          "Pick the image format and quality you want.",
          "Download your converted PNG or JPG images directly.",
        ]}
        faqs={[
          {
            question: "Does PDF to Images work offline?",
            answer:
              "Yes. Once loaded, rendering happens locally inside your browser.",
          },
          {
            question: "Is there any signup required?",
            answer:
              "No. Convert and download your images immediately for free.",
          },
        ]}
        relatedTools={[
          { href: "/images-to-pdf", title: "Images to PDF", description: "Combine JPG/PNG into a PDF." },
          { href: "/compress", title: "Compress PDF", description: "Reduce PDF file size offline." },
          { href: "/split", title: "Split PDF", description: "Extract individual PDF pages." },
        ]}
      />
    </>
  );
}
