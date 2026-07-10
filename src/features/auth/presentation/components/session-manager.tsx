"use client";

import { useEffect, useState } from "react";

import { revokeSessionAction } from "@/features/auth/application/actions/auth.actions";
import type { UserSessionDevice } from "@/features/auth/domain";
import { fetchUserSessions } from "@/features/auth/infrastructure/api/auth-repository";
import { useAuth } from "@/features/auth/presentation/providers/auth-provider";
import { Button } from "@/shared/components/atoms";
import { Typography } from "@/shared/components/atoms/typography";
import { AppCard, AppCardContent, AppCardHeader, AppCardTitle, toast } from "@/shared/components/organisms";
import { createClient } from "@/shared/lib/supabase/client";

export function SessionManager() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [fetchState, setFetchState] = useState<{
    userId: string | null;
    sessions: UserSessionDevice[];
  }>({ userId: null, sessions: [] });

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    void (async () => {
      const supabase = createClient();
      const data = await fetchUserSessions(supabase, userId);
      if (!cancelled) {
        setFetchState({ userId, sessions: data });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const isLoading = !!userId && fetchState.userId !== userId;
  const sessions = userId && fetchState.userId === userId ? fetchState.sessions : [];

  async function handleRevoke(sessionId: string) {
    const result = await revokeSessionAction(sessionId);
    if (result.error) {
      toast.error("Could not revoke session", { description: result.error });
      return;
    }
    toast.success("Session revoked");
    if (userId) {
      const supabase = createClient();
      const data = await fetchUserSessions(supabase, userId);
      setFetchState({ userId, sessions: data });
    }
  }

  return (
    <AppCard>
      <AppCardHeader>
        <AppCardTitle>Active sessions</AppCardTitle>
      </AppCardHeader>
      <AppCardContent className="space-y-3">
        {isLoading && (
          <Typography variant="body-sm" muted>
            Loading sessions...
          </Typography>
        )}
        {!isLoading && sessions.length === 0 && (
          <Typography variant="body-sm" muted>
            No active sessions tracked yet.
          </Typography>
        )}
        {sessions.map((device) => (
          <div
            key={device.id}
            className="flex items-center justify-between rounded-lg border border-border/50 p-3"
          >
            <div>
              <Typography variant="body-sm" className="font-medium">
                {device.deviceName ?? "Unknown device"}
                {device.isCurrent && (
                  <span className="ml-2 text-caption text-primary">(current)</span>
                )}
              </Typography>
              <Typography variant="caption" muted>
                Last active {new Date(device.lastActiveAt).toLocaleString()}
              </Typography>
            </div>
            {!device.isCurrent && (
              <Button variant="outline" size="sm" onClick={() => handleRevoke(device.id)}>
                Revoke
              </Button>
            )}
          </div>
        ))}
      </AppCardContent>
    </AppCard>
  );
}
