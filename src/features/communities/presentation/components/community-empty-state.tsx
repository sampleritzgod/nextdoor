import Link from "next/link";

import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { Button, Typography } from "@/shared/components/atoms";

type CommunityEmptyStateProps = {
  title?: string;
  description?: string;
};

export function CommunityEmptyState({
  title = "You're not part of a community yet.",
  description = "Join or create one to see local posts.",
}: CommunityEmptyStateProps) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center rounded-xl border border-border bg-card p-8 py-16 text-center shadow-xs">
      <div className="mb-6 flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-3xl shadow-xs">
        🏠
      </div>
      <Typography variant="heading-sm" className="font-bold text-foreground">
        {title}
      </Typography>
      <Typography variant="body-sm" muted className="mt-2.5 max-w-xs font-semibold leading-relaxed">
        {description}
      </Typography>
      <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:flex-row">
        <Link href={COMMUNITY_ROUTES.SEARCH} className="w-full sm:w-auto">
          <Button className="w-full rounded-lg font-semibold shadow-xs">Join a Community</Button>
        </Link>
        <Link href={COMMUNITY_ROUTES.CREATE} className="w-full sm:w-auto">
          <Button
            variant="outline"
            className="w-full rounded-lg border-border bg-background font-semibold hover:bg-secondary"
          >
            Create Community
          </Button>
        </Link>
      </div>
    </div>
  );
}
