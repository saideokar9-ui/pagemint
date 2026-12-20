import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "PDF to WinWord Converter Offline — Free Tool (No Upload)",
  description:
    "Convert PDF files into editable Word-compatible documents locally in your browser with no file uploads.",
  alternates: { canonical: "/pdf-to-winword" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="PDF to WinWord"
        heading="Convert PDF to Editable WinWord Format Offline"
        summary="Extract and convert PDF content into Word-compatible documents right in your browser while keeping sensitive files on your own device."
        steps={[
          "Load the PDF file you want to convert.",
          "Run the local browser conversion.",
          "Download your editable document instantly.",
        ]}
        faqs={[
          {
            question: "Is my document uploaded to a server during conversion?",
            answer:
              "No. Conversion runs locally in your browser for privacy.",
          },
          {
            question: "Can I use the output in Microsoft Word?",
            answer:
              "Yes. The exported file is formatted to open in Word-compatible editors.",
          },
        ]}
        relatedTools={[
          { href: "/pdf-to-word", title: "PDF to Word", description: "Convert PDF to editable DOCX." },
          { href: "/pdf-to-images", title: "PDF to Images", description: "Export pages as PNG or JPG." },
          { href: "/compress", title: "Compress PDF", description: "Shrink PDF file size offline." },
        ]}
      />
    </>
  );
}
