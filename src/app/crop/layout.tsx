import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Crop PDF Pages Offline — Free Browser Tool (No Upload)",
  description:
    "Trim margins and crop PDF pages locally in your browser. Zero server uploads, no watermarks, and free to use.",
  alternates: { canonical: "/crop" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Crop PDF"
        heading="Crop PDF Margins Offline — Private & Instant"
        summary="Trim unwanted whitespace or crop specific sections of your PDF pages directly in your browser. Your documents stay on your device with zero server uploads."
        steps={[
          "Select or drag your PDF file into the Crop tool above.",
          "Adjust the crop area or margins for your pages.",
          "Download the cleanly cropped PDF instantly.",
        ]}
        faqs={[
          {
            question: "Are my PDFs uploaded when cropping?",
            answer:
              "No. Cropping runs locally in your browser, so your files stay on your device.",
          },
          {
            question: "Will cropping reduce text sharpness?",
            answer:
              "No. Cropping adjusts the visible page boundary without rasterizing your text.",
          },
        ]}
        relatedTools={[
          { href: "/rotate", title: "Rotate PDF", description: "Rotate pages permanently offline." },
          { href: "/organize", title: "Organize PDF", description: "Reorder or delete PDF pages." },
          { href: "/compress", title: "Compress PDF", description: "Reduce PDF file size locally." },
        ]}
      />
    </>
  );
}
