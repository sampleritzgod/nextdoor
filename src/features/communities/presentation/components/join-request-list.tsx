"use client";

import { Check, X } from "lucide-react";

import { usePendingJoinRequests } from "@/features/communities/application/hooks/use-community";
import { Avatar, AvatarFallback, Button, Typography } from "@/shared/components/atoms";
import { AppCard, AppCardContent, AppCardHeader, AppCardTitle, toast } from "@/shared/components/organisms";

type JoinRequestListProps = {
  showEmpty?: boolean;
  className?: string;
};

export function JoinRequestList({ showEmpty = false }: JoinRequestListProps) {
  const { requests, approve, reject, isApproving, isRejecting } = usePendingJoinRequests();

  if (requests.length === 0) {
    if (!showEmpty) return null;

    return (
      <AppCard>
        <AppCardHeader>
          <AppCardTitle>Pending Join Requests</AppCardTitle>
        </AppCardHeader>
        <AppCardContent>
          <Typography variant="body-sm" muted>
            No pending requests. Share your invite link from Invite Members to bring neighbors in.
          </Typography>
        </AppCardContent>
      </AppCard>
    );
  }

  return (
    <AppCard>
      <AppCardHeader>
        <AppCardTitle>Pending Join Requests ({requests.length})</AppCardTitle>
      </AppCardHeader>
      <AppCardContent className="space-y-3">
        {requests.map((request) => (
          <div
            key={request.id}
            className="flex items-center justify-between gap-4 rounded-lg border border-border/50 p-3"
          >
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback>
                  {request.displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <Typography variant="body-sm" className="font-medium">
                  {request.displayName}
                </Typography>
                {request.message && (
                  <Typography variant="caption" muted className="line-clamp-2">
                    {request.message}
                  </Typography>
                )}
                <Typography variant="caption" muted>
                  {request.requestType === "switch" ? "Switch request" : "Join request"} ·{" "}
                  {new Date(request.createdAt).toLocaleDateString()}
                </Typography>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={isRejecting}
                onClick={() => {
                  reject(request.id, {
                    onError: (error) => {
                      toast.error("Could not reject request", {
                        description: error instanceof Error ? error.message : undefined,
                      });
                    },
                  });
                  toast.message("Request rejected");
                }}
                aria-label={`Reject ${request.displayName}`}
              >
                <X className="size-4" aria-hidden />
              </Button>
              <Button
                size="sm"
                disabled={isApproving}
                onClick={() => {
                  approve(request.id, {
                    onSuccess: () => {
                      toast.success(`${request.displayName} approved`);
                    },
                    onError: (error) => {
                      toast.error("Could not approve request", {
                        description: error instanceof Error ? error.message : undefined,
                      });
                    },
                  });
                }}
                aria-label={`Approve ${request.displayName}`}
              >
                <Check className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        ))}
      </AppCardContent>
    </AppCard>
  );
}
