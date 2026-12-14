import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito } from "next/font/google";
import ServiceWorker from "@/components/ServiceWorker";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-display" });
const body = Nunito({ subsets: ["latin"], weight: ["500", "700", "800"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Pancake",
  description: "Log volleyball points during the game. Get the clips after.",
  applicationName: "Pancake",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Pancake", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#1f6b45",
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
