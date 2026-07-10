"use client";

import { AlertCircle } from "lucide-react";

import { Button, Typography } from "@/shared/components/atoms";

type ErrorFallbackProps = {
  title?: string;
  message?: string;
  reset?: () => void;
};

export function ErrorFallback({
  title = "Something went wrong",
  message = "An unexpected error occurred. Please try again.",
  reset,
}: ErrorFallbackProps) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10">
        <AlertCircle className="size-6 text-destructive" />
      </div>
      <div className="space-y-2">
        <Typography as="h2" variant="heading-sm">
          {title}
        </Typography>
        <Typography variant="body-sm" muted className="max-w-md">
          {message}
        </Typography>
      </div>
      {reset && (
        <Button onClick={reset} variant="outline">
          Try again
        </Button>
      )}
    </div>
  );
}
