"use client";

import type { ReactNode } from "react";

import { Label, Typography } from "@/shared/components/atoms";
import { cn } from "@/shared/lib/utils";

type FormFieldProps = {
  label: string;
  htmlFor?: string;
  description?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
};

export function FormField({
  label,
  htmlFor,
  description,
  error,
  required,
  children,
  className,
}: FormFieldProps) {
  const errorId = error ? `${htmlFor}-error` : undefined;
  const descriptionId = description ? `${htmlFor}-description` : undefined;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={htmlFor} className="text-sm font-semibold text-foreground">
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden>
            *
          </span>
        )}
      </Label>
      {description && (
        <Typography
          id={descriptionId}
          variant="caption"
          className="leading-relaxed text-muted-foreground"
        >
          {description}
        </Typography>
      )}
      <div aria-describedby={[descriptionId, errorId].filter(Boolean).join(" ") || undefined}>
        {children}
      </div>
      {error && (
        <Typography
          id={errorId}
          variant="caption"
          className="text-destructive"
          role="alert"
        >
          {error}
        </Typography>
      )}
    </div>
  );
}
