"use client";

import { createContext, use, type ReactNode } from "react";
import type { AiAccess } from "@/types/ai";

const AiAccessContext = createContext<Promise<AiAccess> | null>(null);

interface AiAccessProviderProps {
  // Decided on the server (see getAiAccess), so the client never works out Pro status
  access: Promise<AiAccess>;
  children: ReactNode;
}

export function AiAccessProvider({ access, children }: AiAccessProviderProps) {
  return <AiAccessContext value={access}>{children}</AiAccessContext>;
}

// Suspends until the server's answer arrives, so render the caller inside <Suspense>
export function useAiAccess(): AiAccess {
  const access = use(AiAccessContext);
  return access ? use(access) : "unavailable";
}
