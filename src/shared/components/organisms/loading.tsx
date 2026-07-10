import { Spinner, Typography } from "@/shared/components/atoms";
import { SkeletonFeed } from "@/shared/components/molecules/skeleton-patterns";
import { cn } from "@/shared/lib/utils";

type PageLoadingProps = {
  message?: string;
  className?: string;
};

export function PageLoading({
  message = "Loading your community...",
  className,
}: PageLoadingProps) {
  return (
    <div
      className={cn(
        "flex min-h-[50vh] flex-col items-center justify-center gap-4",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <Spinner size="lg" />
      <Typography variant="body-sm" muted>
        {message}
      </Typography>
    </div>
  );
}

type OverlayLoadingProps = {
  message?: string;
  className?: string;
};

export function OverlayLoading({ message, className }: OverlayLoadingProps) {
  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background/90",
        className,
      )}
      role="alert"
      aria-busy="true"
      aria-live="assertive"
    >
      <Spinner size="lg" />
      {message && (
        <Typography variant="body-sm" muted>
          {message}
        </Typography>
      )}
    </div>
  );
}

type ContentLoadingProps = {
  variant?: "feed" | "list" | "spinner";
  count?: number;
  className?: string;
};

export function ContentLoading({
  variant = "spinner",
  count = 3,
  className,
}: ContentLoadingProps) {
  if (variant === "feed") {
    return <SkeletonFeed count={count} />;
  }

  if (variant === "list") {
    return (
      <div className={className}>
        <SkeletonFeed count={count} />
      </div>
    );
  }

  return (
    <div className={cn("flex items-center justify-center py-12", className)}>
      <Spinner size="md" />
    </div>
  );
}

export { PageLoading as PageLoader };
export { Spinner, SkeletonFeed };
