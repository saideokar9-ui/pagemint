import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Add Page Numbers to PDF Offline — Free Tool (No Upload)",
  description:
    "Insert customizable page numbers into PDF documents directly in your browser with zero server uploads.",
  alternates: { canonical: "/page-numbers" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Add Page Numbers"
        heading="Add Page Numbers to Any PDF Offline"
        summary="Quickly number reports, assignments, legal packets, and eBooks directly inside your browser without uploading your files to a remote server."
        steps={[
          "Select the PDF file you want to number.",
          "Choose your preferred numbering format and position.",
          "Download the numbered PDF immediately.",
        ]}
        faqs={[
          {
            question: "Are my files kept private when adding page numbers?",
            answer:
              "Yes. Page numbering runs client-side in your browser with zero server uploads.",
          },
          {
            question: "Does PageMint add any watermark?",
            answer:
              "No. Only the page numbers you configure are added to your document.",
          },
        ]}
        relatedTools={[
          { href: "/watermark", title: "Watermark PDF", description: "Add custom text watermarks offline." },
          { href: "/merge", title: "Merge PDF", description: "Combine multiple PDFs into one." },
          { href: "/organize", title: "Organize PDF", description: "Reorder or remove PDF pages." },
        ]}
      />
    </>
  );
}
