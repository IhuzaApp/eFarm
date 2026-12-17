import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { NavbarWithSession } from "@/components/layout/SessionChrome";
import Footer from "@/components/layout/Footer";
import NavigationProgress from "@/components/layout/NavigationProgress";
import StoreHydrator from "@/components/layout/StoreHydrator";
import SiteChrome from "@/components/layout/SiteChrome";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "eFarm - Animal Marketplace & Management Platform",
  description: "Discover, buy and adopt pets and farm animals while managing lifetime health records and ownership history.",
  keywords: ["pets", "farm animals", "adoption", "marketplace", "animal management", "veterinary records"],
  authors: [{ name: "eFarm" }],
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
        <NavigationProgress />
        <StoreHydrator />
        <SiteChrome header={<NavbarWithSession />} footer={<Footer />}>
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
