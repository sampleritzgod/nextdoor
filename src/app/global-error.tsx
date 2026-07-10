"use client";

import { ErrorFallback } from "@/shared/components/feedback/error-fallback";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <ErrorFallback
          title="Application error"
          message={error.message || "A critical error occurred."}
          reset={reset}
        />
      </body>
    </html>
  );
}
