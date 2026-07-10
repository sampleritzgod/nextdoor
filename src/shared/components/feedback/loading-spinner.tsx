import { Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/utils";

type LoadingSpinnerProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
};

const sizeMap = {
  sm: "size-4",
  md: "size-6",
  lg: "size-10",
} as const;

export function LoadingSpinner({ className, size = "md" }: LoadingSpinnerProps) {
  return (
    <Loader2
      className={cn("animate-spin text-muted-foreground", sizeMap[size], className)}
      aria-label="Loading"
    />
  );
}
