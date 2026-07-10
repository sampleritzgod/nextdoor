"use client";

import { ErrorFallback } from "@/shared/components/feedback/error-fallback";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      title="Something went wrong"
      message={error.message || "An unexpected error occurred."}
      reset={reset}
    />
  );
}
