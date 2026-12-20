import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "PageMint — Free Offline PDF Tools (No Upload, 100% Private)",
    template: "%s | PageMint",
  },
  description:
    "Merge, split, compress, rotate, crop, watermark, and convert PDFs directly in your browser. Zero server uploads — your files never leave your device.",
  verification: {
    google: "HLfACXN9wCvXVQ0cqharcZavscVs5p4tKZ6rAPLcvfk",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
