"use client";

import type { ReactNode } from "react";

import { AuthProvider } from "@/features/auth/presentation/providers/auth-provider";
import { QueryProvider } from "@/shared/components/providers/query-provider";
import { ThemeProvider } from "@/shared/components/providers/theme-provider";
import { Toaster } from "@/shared/components/organisms/app-toast";
import { TooltipProvider } from "@/shared/components/ui/tooltip";

type AppProvidersProps = {
  children: ReactNode;
};

/**
 * Root providers — auth and query cache survive all route transitions (SPA shell).
 * Protected layouts only add shell chrome; they do not remount auth.
 */
export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <AuthProvider>
          <TooltipProvider delay={200}>
            {children}
            <Toaster richColors closeButton position="top-right" />
          </TooltipProvider>
        </AuthProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
