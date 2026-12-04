// src/app/layout.tsx - Updated with better viewport settings
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SessionProvider } from "@/contexts/session-context";

export const metadata: Metadata = {
  title: "LexAI",
  description: "Legal questions, clearer answers, with source references when available.",
  publisher: "LexAI",
  creator: "Meghraj Jare",
  applicationName: "LexAI",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false, // Prevent zoom issues that can cause viewport snapping
  viewportFit: "contain",
  // Remove interactiveWidget temporarily to test
  // interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans overflow-x-hidden">
        <SessionProvider>
          {children}
          <SpeedInsights />
        </SessionProvider>
      </body>
    </html>
  );
}
