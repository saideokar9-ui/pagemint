import { Footer } from "@/components/Footer";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = "https://pagemint-bay.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "PageMint — Free Offline PDF Tools (No Upload, 100% Private)",
    template: "%s | PageMint",
  },
  description:
    "Merge, split, compress, rotate, crop, watermark, and convert PDFs directly in your browser. Zero server uploads — your files never leave your device.",
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "PageMint",
    title: "PageMint — Free Offline PDF Tools (No Upload, 100% Private)",
    description:
      "Merge, split, compress, rotate, crop, watermark, and convert PDFs directly in your browser. Zero server uploads — your files never leave your device.",
  },
  twitter: {
    card: "summary",
    title: "PageMint — Free Offline PDF Tools",
    description:
      "Merge, split, compress, rotate, crop, watermark, and convert PDFs directly in your browser. Zero server uploads.",
  },
  verification: {
    google: "HLfACXN9wCvXVQ0cqharcZavscVs5p4tKZ6rAPLcvfk",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "PageMint",
  url: SITE_URL,
  description:
    "Free offline PDF utility tools that run directly in your browser with zero server uploads.",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
        <Analytics />
              <Footer />
      </body>
    </html>
  );
}
