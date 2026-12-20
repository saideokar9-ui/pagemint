import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Protect PDF Offline — Add Password Encryption (No Upload)",
  description:
    "Encrypt and password-protect PDF files locally in your browser. Zero uploads so your sensitive documents stay private.",
  alternates: { canonical: "/protect" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Protect PDF"
        heading="Password-Protect PDF Files Offline"
        summary="Lock down confidential contracts, financial statements, and personal documents by adding password encryption locally in your browser—your password and PDF never touch a server."
        steps={[
          "Select the PDF file you want to protect.",
          "Enter a strong password to encrypt the document.",
          "Download your password-protected PDF immediately.",
        ]}
        faqs={[
          {
            question: "Is my password sent to any server?",
            answer:
              "No. Encryption runs locally in your browser, so neither your password nor your file leaves your device.",
          },
          {
            question: "What if I forget my PDF password?",
            answer:
              "Because PageMint does not store your password or file, be sure to keep a copy of the password in a safe place.",
          },
        ]}
        relatedTools={[
          { href: "/unlock", title: "Unlock PDF", description: "Remove a password from a PDF you own." },
          { href: "/metadata", title: "Edit Metadata", description: "Clean hidden PDF properties." },
          { href: "/watermark", title: "Watermark PDF", description: "Add custom text watermarks." },
        ]}
      />
    </>
  );
}
