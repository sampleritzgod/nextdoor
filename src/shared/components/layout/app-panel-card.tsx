import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

type AppPanelCardProps = {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  padding?: "sm" | "md" | "lg";
};

const paddingClass = {
  sm: "p-4",
  md: "p-5",
  lg: "p-6",
} as const;

export function AppPanelCard({
  title,
  action,
  children,
  className,
  padding = "md",
}: AppPanelCardProps) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border bg-card",
        paddingClass[padding],
        className,
      )}
    >
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="text-sm font-semibold text-foreground">{title}</h2> : <span />}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
