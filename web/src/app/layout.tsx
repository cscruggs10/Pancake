import type { Metadata, Viewport } from "next";
import { Inter, Nunito } from "next/font/google";
import ServiceWorker from "@/components/ServiceWorker";
import { TAGLINE } from "@/lib/tagline";
import "./globals.css";

const display = Inter({ subsets: ["latin"], weight: ["800", "900"], variable: "--font-display" });
const body = Nunito({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-body" });

export const metadata: Metadata = {
  title: `Pancake — ${TAGLINE}`,
  description: TAGLINE,
  applicationName: "Pancake",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Pancake",
    statusBarStyle: "default",
    startupImage: "/apple-touch-startup.png",
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#f3f0e8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body style={{ fontFamily: "var(--font-body), sans-serif" }}>
        <ServiceWorker />
        {children}
      </body>
    </html>
  );
}
