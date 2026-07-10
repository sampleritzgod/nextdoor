"use client";

import { Copy, Link2, QrCode } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import {
  createCommunityInvite,
  fetchCommunityInvites,
} from "@/features/communities/infrastructure/api/communities-repository";
import type { CommunityInvite } from "@/features/communities/domain";
import { canPerform } from "@/features/communities/domain/constants";
import { JoinRequestList } from "@/features/communities/presentation/components/join-request-list";
import { Button, Input, Typography } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { AppCard, AppCardContent, AppCardHeader, AppCardTitle, toast } from "@/shared/components/organisms";
import { env } from "@/shared/lib/env";
import { createClient } from "@/shared/lib/supabase/client";

function InviteQrCode({ url }: { url: string }) {
  const qrUrl = useMemo(
    () =>
      `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`,
    [url],
  );

  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-background p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={qrUrl} alt="QR code for invite link" width={200} height={200} className="rounded-md" />
      <Typography variant="caption" muted>
        Scan to join
      </Typography>
    </div>
  );
}

export function InvitePanel() {
  const { community, role } = useCurrentCommunity();
  const [invites, setInvites] = useState<CommunityInvite[]>([]);
  const [label, setLabel] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const communityInviteUrl = community
    ? `${env.NEXT_PUBLIC_APP_URL}/communities/join/${community.inviteCode}`
    : "";

  useEffect(() => {
    async function load() {
      if (!community) return;
      const supabase = createClient();
      const data = await fetchCommunityInvites(supabase, community.id);
      setInvites(data);
    }
    void load();
  }, [community]);

  async function handleCreateInvite() {
    if (!community) return;
    setIsCreating(true);
    const supabase = createClient();
    const result = await createCommunityInvite(supabase, community.id, {
      label: label || undefined,
      expiresInDays: 30,
      maxUses: 50,
    });
    setIsCreating(false);

    if (result.error) {
      toast.error("Could not create invite", { description: result.error });
      return;
    }

    if (result.invite) {
      setInvites((prev) => [result.invite!, ...prev]);
      toast.success("Invite link created");
      setLabel("");
    }
  }

  function copyToClipboard(text: string, message: string) {
    void navigator.clipboard.writeText(text);
    toast.success(message);
  }

  if (!community) return null;

  const canApprove = canPerform(role, "members.approve");

  return (
    <div className="space-y-6">
      {canApprove ? <JoinRequestList showEmpty /> : null}

      <div>
        <Typography variant="heading-md">Invite Members</Typography>
        <Typography variant="body-sm" muted className="mt-1">
          Share a secure link or QR code. New members still require admin approval.
        </Typography>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AppCard>
          <AppCardHeader>
            <AppCardTitle className="flex items-center gap-2">
              <Link2 className="size-4" aria-hidden />
              Community Invite Link
            </AppCardTitle>
          </AppCardHeader>
          <AppCardContent className="space-y-3">
            <div className="flex gap-2">
              <Input readOnly value={communityInviteUrl} aria-label="Community invite URL" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyToClipboard(communityInviteUrl, "Invite link copied")}
                aria-label="Copy invite link"
              >
                <Copy className="size-4" />
              </Button>
            </div>
            <Typography variant="caption" muted>
              Permanent code: <strong>{community.inviteCode}</strong>
            </Typography>
          </AppCardContent>
        </AppCard>

        <AppCard>
          <AppCardHeader>
            <AppCardTitle className="flex items-center gap-2">
              <QrCode className="size-4" aria-hidden />
              QR Code
            </AppCardTitle>
          </AppCardHeader>
          <AppCardContent>
            <InviteQrCode url={communityInviteUrl} />
          </AppCardContent>
        </AppCard>
      </div>

      <AppCard>
        <AppCardHeader>
          <AppCardTitle>Create Secure Invite Link</AppCardTitle>
        </AppCardHeader>
        <AppCardContent className="space-y-3">
          <FormField label="Label (optional)" htmlFor="invite-label">
            <Input
              id="invite-label"
              placeholder="Housewarming party"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </FormField>
          <Button onClick={handleCreateInvite} disabled={isCreating}>
            {isCreating ? "Creating..." : "Generate Invite Link"}
          </Button>

          {invites.length > 0 && (
            <ul className="mt-4 space-y-2">
              {invites.map((invite) => {
                const url = `${env.NEXT_PUBLIC_APP_URL}/communities/join/${invite.inviteCode}`;
                return (
                  <li
                    key={invite.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/50 p-3"
                  >
                    <div>
                      <Typography variant="body-sm" className="font-medium">
                        {invite.label ?? invite.inviteCode}
                      </Typography>
                      <Typography variant="caption" muted>
                        {invite.useCount} uses
                        {invite.maxUses ? ` / ${invite.maxUses}` : ""}
                      </Typography>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(url, "Link copied")}
                    >
                      <Copy className="size-4" aria-hidden />
                      Copy
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </AppCardContent>
      </AppCard>
    </div>
  );
}
