import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Rotate PDF Pages Offline — Save Permanently (No Upload)",
  description:
    "Rotate individual or all PDF pages 90, 180, or 270 degrees directly in your browser and download instantly.",
  alternates: { canonical: "/rotate" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Rotate PDF"
        heading="Rotate PDF Pages Permanently Offline"
        summary="Fix sideways or upside-down scans permanently in seconds. Rotate single pages or the entire document directly inside your browser with zero uploads."
        steps={[
          "Load your PDF document into the Rotate tool.",
          "Rotate individual pages or all pages by 90, 180, or 270 degrees.",
          "Download the permanently rotated PDF.",
        ]}
        faqs={[
          {
            question: "Will the rotation stay saved when I reopen the PDF?",
            answer:
              "Yes. The downloaded PDF saves the new orientation permanently for all viewers.",
          },
          {
            question: "Does rotating a PDF upload my file?",
            answer:
              "No. Rotation is processed locally in your browser.",
          },
        ]}
        relatedTools={[
          { href: "/crop", title: "Crop PDF", description: "Trim unwanted PDF margins." },
          { href: "/organize", title: "Organize PDF", description: "Reorder or remove PDF pages." },
          { href: "/merge", title: "Merge PDF", description: "Combine multiple PDFs into one." },
        ]}
      />
    </>
  );
}
