import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import StoreHydrator from "@/components/layout/StoreHydrator";
import SiteChrome from "@/components/layout/SiteChrome";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PetConnect - Pet Marketplace & Management Platform",
  description: "Discover, purchase, and adopt pets while managing lifetime medical records and ownership history.",
  keywords: ["pets", "adoption", "marketplace", "pet management", "veterinary records"],
  authors: [{ name: "PetConnect" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#059669",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${inter.variable} scroll-smooth`}
    >
      <body className="min-h-screen flex flex-col font-sans antialiased">
        <StoreHydrator />
        <SiteChrome header={<Navbar />} footer={<Footer />}>
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
