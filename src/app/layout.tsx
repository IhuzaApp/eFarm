import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { NavbarWithSession } from "@/components/layout/SessionChrome";
import Footer from "@/components/layout/Footer";
import NavigationProgress from "@/components/layout/NavigationProgress";
import SiteChrome from "@/components/layout/SiteChrome";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// GOOGLE_SEO is the Search Console verification text. It may be the whole "google-site-verification=..." line from DNS, or only the token.
const googleVerification = process.env.GOOGLE_SEO?.trim().replace(/^google-site-verification=/, "") || undefined;

export const metadata: Metadata = {
  metadataBase: new URL((process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "")),
  title: { default: "eFarm - Animal Marketplace & Management Platform", template: "%s" },
  description: "Discover, buy and adopt pets and farm animals while managing lifetime health records and ownership history.",
  keywords: ["pets", "farm animals", "adoption", "marketplace", "animal management", "veterinary records", "Rwanda"],
  authors: [{ name: "eFarm" }],
  applicationName: "eFarm",
  openGraph: { type: "website", siteName: "eFarm", title: "eFarm - Animal Marketplace & Management Platform", description: "Discover, buy and adopt pets and farm animals in Rwanda, and keep their health records for life." },
  verification: googleVerification ? { google: googleVerification } : undefined,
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
        <SiteChrome header={<NavbarWithSession />} footer={<Footer />}>
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
