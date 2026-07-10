import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

type AppPageLayoutProps = {
  children: ReactNode;
  rightPanel?: ReactNode;
  leftSidebar?: ReactNode;
  className?: string;
  mainClassName?: string;
  /** Feed-style narrow main column (800–900px) */
  mainWidth?: "feed" | "default" | "wide" | "full";
};

const mainWidthClass = {
  feed: "max-w-[880px]",
  default: "max-w-none",
  wide: "max-w-none",
  full: "max-w-none",
} as const;

export function AppPageLayout({
  children,
  rightPanel,
  leftSidebar,
  className,
  mainClassName,
  mainWidth = "default",
}: AppPageLayoutProps) {
  if (leftSidebar) {
    return (
      <div className={cn("mx-auto w-full max-w-[1400px]", className)}>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-[88px] space-y-1">{leftSidebar}</div>
          </aside>
          <div className={cn("min-w-0", mainClassName)}>{children}</div>
        </div>
      </div>
    );
  }

  if (rightPanel) {
    return (
      <div className={cn("mx-auto w-full max-w-[1400px]", className)}>
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className={cn("min-w-0", mainWidthClass[mainWidth], mainClassName)}>{children}</div>
          <aside className="hidden xl:block">
            <div className="sticky top-[88px] space-y-5">{rightPanel}</div>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("mx-auto w-full max-w-[1400px]", className)}>
      <div className={cn("min-w-0", mainWidthClass[mainWidth], mainClassName)}>{children}</div>
    </div>
  );
}
