import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Edit PDF Metadata Offline — Title, Author & Tags",
  description:
    "View, edit, or strip PDF metadata properties locally in your browser without uploading files to any server.",
  alternates: { canonical: "/metadata" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Edit PDF Metadata"
        heading="Edit or Remove PDF Metadata Offline"
        summary="Inspect, update, or clean hidden PDF document properties like title, author, subject, and keywords directly in your browser before sharing sensitive files."
        steps={[
          "Load your PDF document into the metadata editor.",
          "Edit or clear the title, author, subject, or keyword fields.",
          "Save and download your updated PDF locally.",
        ]}
        faqs={[
          {
            question: "Why should I edit or strip PDF metadata?",
            answer:
              "PDFs often store author names, creation dates, and software details. Removing them helps protect your privacy before sharing publicly.",
          },
          {
            question: "Does this upload my PDF?",
            answer:
              "No. Metadata inspection and editing happen entirely inside your browser.",
          },
        ]}
        relatedTools={[
          { href: "/protect", title: "Protect PDF", description: "Add password encryption locally." },
          { href: "/watermark", title: "Watermark PDF", description: "Stamp custom text watermarks." },
          { href: "/unlock", title: "Unlock PDF", description: "Remove PDF password restrictions." },
        ]}
      />
    </>
  );
}
