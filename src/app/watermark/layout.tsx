import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Watermark PDF Offline — Add Text Watermark (No Upload)",
  description:
    "Stamp custom text watermarks across PDF pages locally in your browser with zero file uploads.",
  alternates: { canonical: "/watermark" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Watermark PDF"
        heading="Add Custom Text Watermarks to PDFs Offline"
        summary="Stamp CONFIDENTIAL, DRAFT, or your own custom watermark across PDF pages directly inside your browser without uploading sensitive files."
        steps={[
          "Select your PDF file from your device.",
          "Type your watermark text and adjust appearance settings.",
          "Download the watermarked PDF immediately.",
        ]}
        faqs={[
          {
            question: "Are my files uploaded when watermarking?",
            answer:
              "No. Watermarking runs client-side inside your browser.",
          },
          {
            question: "Can I add custom watermark text to every page?",
            answer:
              "Yes. Enter any text you want and stamp it cleanly across your PDF pages.",
          },
        ]}
        relatedTools={[
          { href: "/page-numbers", title: "Page Numbers", description: "Number PDF pages offline." },
          { href: "/protect", title: "Protect PDF", description: "Add password encryption locally." },
          { href: "/metadata", title: "Edit Metadata", description: "Update or strip PDF properties." },
        ]}
      />
    </>
  );
}
