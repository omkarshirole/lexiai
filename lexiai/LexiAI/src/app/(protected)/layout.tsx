// app/(protected)/layout.tsx — Unified Dashboard Layout with shared CardNav
import type React from "react";
import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { FloatingNavigation } from "@/components/protected/floating-navigation";
import { QueryProvider } from "@/contexts/query-provider";
import { ProtectedLayoutShell } from "@/components/protected/providers";

export const metadata: Metadata = {
  title: {
    template: "%s | LexiAI",
    default: "Dashboard | LexiAI",
  },
  description:
    "AI-powered legal assistance dashboard for modern legal professionals",
  keywords: ["legal", "AI", "dashboard", "contract review", "legal research"],
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <QueryProvider>
        <ProtectedLayoutShell>
          {children}
        </ProtectedLayoutShell>
        <FloatingNavigation />
      </QueryProvider>
      <Toaster />
    </ThemeProvider>
  );
}
