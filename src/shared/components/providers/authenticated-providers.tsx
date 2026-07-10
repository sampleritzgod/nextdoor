"use client";

import type { ReactNode } from "react";

/** @deprecated Auth is hoisted to AppProviders. This passthrough remains for layout clarity. */
export function AuthenticatedProviders({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
