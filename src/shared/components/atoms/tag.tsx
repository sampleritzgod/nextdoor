"use client";

import type { ComponentProps } from "react";
import { X } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/shared/lib/utils";

const tagVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-caption font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-border bg-muted text-foreground hover:bg-muted/80",
        primary: "border-primary/20 bg-primary/10 text-primary hover:bg-primary/15",
        secondary:
          "border-border bg-muted text-foreground hover:bg-muted/80",
        accent: "border-accent-foreground/10 bg-accent text-accent-foreground",
        success: "border-success/20 bg-success/10 text-success",
        warning: "border-warning/30 bg-warning/15 text-warning-foreground",
        outline: "border-border bg-transparent text-foreground hover:bg-muted",
      },
      size: {
        sm: "px-2 py-0 text-[0.6875rem]",
        md: "px-2.5 py-0.5",
        lg: "px-3 py-1 text-body-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  },
);

type TagProps = ComponentProps<"span"> &
  VariantProps<typeof tagVariants> & {
    onRemove?: () => void;
  };

export function Tag({
  className,
  variant,
  size,
  onRemove,
  children,
  ...props
}: TagProps) {
  return (
    <span className={cn(tagVariants({ variant, size }), className)} {...props}>
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="ml-0.5 rounded-full p-0.5 hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          aria-label="Remove tag"
        >
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

export { tagVariants };
