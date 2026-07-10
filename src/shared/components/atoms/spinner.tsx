import { Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/utils";

type SpinnerProps = {
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  label?: string;
};

const sizeMap = {
  xs: "size-3",
  sm: "size-4",
  md: "size-6",
  lg: "size-8",
} as const;

export function Spinner({ size = "md", className, label = "Loading" }: SpinnerProps) {
  return (
    <Loader2
      role="status"
      aria-label={label}
      className={cn("animate-spin text-primary", sizeMap[size], className)}
    />
  );
}

export function LoadingDots({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      role="status"
      aria-label="Loading"
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-1.5 animate-pulse rounded-full bg-primary"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}
