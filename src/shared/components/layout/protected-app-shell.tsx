"use client";

import type { ReactNode } from "react";
import { memo } from "react";

import { AppNavbar } from "@/shared/components/organisms/app-navbar";
import { AppSidebar } from "@/shared/components/organisms/app-sidebar";
import { useRoutePrefetch } from "@/shared/hooks/use-route-prefetch";
import { SidebarInset, SidebarProvider } from "@/shared/components/ui/sidebar";

const MemoAppSidebar = memo(AppSidebar);
const MemoAppNavbar = memo(AppNavbar);

type ProtectedAppShellProps = {
  children: ReactNode;
};

/** Persistent authenticated chrome — sidebar and navbar do not remount on page change. */
export function ProtectedAppShell({ children }: ProtectedAppShellProps) {
  useRoutePrefetch();

  return (
    <SidebarProvider className="min-h-svh w-full bg-muted text-foreground">
      <MemoAppSidebar />
      <SidebarInset className="min-h-svh bg-muted">
        <MemoAppNavbar />
        <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
