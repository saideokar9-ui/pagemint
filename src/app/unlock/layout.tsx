import type { Metadata } from "next";
import ToolSeoSection from "@/components/ToolSeoSection";

export const metadata: Metadata = {
  title: "Unlock PDF Offline — Remove PDF Password (No Upload)",
  description:
    "Remove password restrictions from PDFs you own directly in your browser. Fast, private, and free.",
  alternates: { canonical: "/unlock" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToolSeoSection
        toolName="Unlock PDF"
        heading="Unlock Password-Protected PDFs Offline"
        summary="Remove password prompts from PDFs you own or have permission to access—processed locally inside your browser so your password and file stay private."
        steps={[
          "Select the password-protected PDF file.",
          "Enter the document's existing password to decrypt it.",
          "Download the unlocked PDF copy to your device.",
        ]}
        faqs={[
          {
            question: "Is it safe to enter my PDF password here?",
            answer:
              "Yes. Decryption runs locally in your browser, so your password is not sent over the internet.",
          },
          {
            question: "Can this unlock a PDF without knowing the password?",
            answer:
              "No. You must provide the current password to remove restrictions from PDFs you own.",
          },
        ]}
        relatedTools={[
          { href: "/protect", title: "Protect PDF", description: "Add password encryption locally." },
          { href: "/merge", title: "Merge PDF", description: "Combine unlocked PDFs into one." },
          { href: "/split", title: "Split PDF", description: "Extract pages offline." },
        ]}
      />
    </>
  );
}
