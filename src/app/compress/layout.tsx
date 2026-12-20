import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Compress PDF Offline — Reduce File Size Free (No Upload)",
  description:
    "Shrink PDF file sizes directly in your browser with zero uploads. Fast, free, and private offline PDF compression.",
  alternates: { canonical: "/compress" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Compress PDF"
        heading="Compress PDF Files Offline — Keep Your Files Private"
        summary="Reduce oversized PDFs for email, job applications, and web uploads without sending your documents to a third-party server. PageMint compresses PDFs locally inside your browser."
        steps={[
          "Load the PDF file you want to shrink.",
          "Choose your preferred compression setting and run the compressor.",
          "Download the smaller PDF file directly to your device.",
        ]}
        faqs={[
          {
            question: "Does compressing a PDF offline upload my data?",
            answer:
              "No. Compression runs entirely on your device inside the browser.",
          },
          {
            question: "Can I use this for resumes and government forms?",
            answer:
              "Yes—since nothing leaves your device, it's well-suited for resumes, tax docs, and ID scans.",
          },
        ]}
        relatedTools={[
          {
            href: "/merge",
            title: "Merge PDF",
            description: "Combine multiple PDFs into one.",
          },
          {
            href: "/pdf-to-images",
            title: "PDF to Images",
            description: "Export PDF pages as PNG or JPG.",
          },
          {
            href: "/protect",
            title: "Protect PDF",
            description: "Add password encryption locally.",
          },
        ]}
      />
    </>
  );
}
