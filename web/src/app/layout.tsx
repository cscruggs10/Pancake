import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ServiceWorker from "@/components/ServiceWorker";
import { TAGLINE } from "@/lib/tagline";
import "./globals.css";

const display = localFont({
  src: [
    { path: "../fonts/inter-latin-800-normal.woff2", weight: "800", style: "normal" },
    { path: "../fonts/inter-latin-900-normal.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
});
const body = localFont({
  src: [
    { path: "../fonts/nunito-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/nunito-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../fonts/nunito-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-body",
  display: "swap",
});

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
