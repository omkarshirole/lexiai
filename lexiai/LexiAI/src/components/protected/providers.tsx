"use client";

import type React from "react";
import { useSession } from "@/contexts/session-context";
import { usePathname } from "next/navigation";
import CardNav from "@/components/react-bits/CardNav";

const NAV_ITEMS = [
  {
    label: "Services",
    bgColor: "#0D0716",
    textColor: "#fff",
    links: [
      {
        label: "AI Chat",
        href: "/services/chat",
        ariaLabel: "AI Chat Service",
      },
      {
        label: "Contract Review",
        href: "/services/contract-review",
        ariaLabel: "Contract Review Service",
      },
    ],
  },
  {
    label: "Dashboard",
    bgColor: "#170D27",
    textColor: "#fff",
    links: [
      {
        label: "Overview",
        href: "/dashboard",
        ariaLabel: "Dashboard Overview",
      },
      {
        label: "Analytics",
        href: "/analytics",
        ariaLabel: "Analytics Dashboard",
      },
    ],
  },
];

export function ProtectedLayoutShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useSession();
  const pathname = usePathname();

  // Chat pages have their own layout (sidebar + liquid metal bg), skip shared nav
  const isChatPage = pathname?.startsWith("/services/chat");

  if (isChatPage) {
    return <div className="flex min-h-screen w-full">{children}</div>;
  }

  return (
    <div className="flex min-h-screen w-full flex-col">
      {/* Shared top navigation */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border/40">
        <CardNav
          items={NAV_ITEMS}
          baseColor="#fff"
          menuColor="#000"
          buttonBgColor="#111"
          buttonTextColor="#fff"
          ease="power3.out"
          user={user!}
        />
      </div>

      {/* Page content with consistent top padding for the fixed header */}
      <main className="flex-1" style={{ paddingTop: "68px" }}>
        {children}
      </main>
    </div>
  );
}
