"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export interface User {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

interface SessionContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export function useSession() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return context;
}

interface SessionProviderProps {
  children: ReactNode;
}

export function SessionProvider({ children }: SessionProviderProps) {
  const router = useRouter();
  const { data, isPending } = authClient.useSession();
  const user: User | null = data?.user ? {
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    image: data.user.image ?? null,
  } : null;

  const signOut = async () => {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  };

  return (
    <SessionContext.Provider value={{ user, loading: isPending, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}
