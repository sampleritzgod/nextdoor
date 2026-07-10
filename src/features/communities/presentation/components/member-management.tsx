"use client";

import { useEffect, useState } from "react";

import { useCurrentCommunity } from "@/features/communities/application/hooks/use-community";
import { canPerform } from "@/features/communities/domain/constants";
import type { CommunityMember } from "@/features/communities/domain";
import {
  fetchCommunityMembers,
  removeMember,
  updateMemberRole,
} from "@/features/communities/infrastructure/api/communities-repository";
import { JoinRequestList } from "@/features/communities/presentation/components/join-request-list";
import { Avatar, AvatarFallback, Button, Typography } from "@/shared/components/atoms";
import { ConfirmDialog } from "@/shared/components/molecules";
import { AppCard, AppCardContent, AppCardHeader, AppCardTitle, toast } from "@/shared/components/organisms";
import { createClient } from "@/shared/lib/supabase/client";

export function MemberManagement() {
  const { community, role } = useCurrentCommunity();
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [memberToRemove, setMemberToRemove] = useState<CommunityMember | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);

  const canManage = canPerform(role, "members.manage_roles");
  const canApprove = canPerform(role, "members.approve");

  useEffect(() => {
    async function load() {
      if (!community) return;
      setIsLoading(true);
      const supabase = createClient();
      const data = await fetchCommunityMembers(supabase, community.id);
      setMembers(data);
      setIsLoading(false);
    }
    void load();
  }, [community]);

  async function handleRoleChange(memberId: string, newRole: "admin" | "moderator" | "member") {
    const supabase = createClient();
    const result = await updateMemberRole(supabase, memberId, newRole);
    if (result.error) {
      toast.error("Could not update role", { description: result.error });
      return;
    }
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m)),
    );
    toast.success("Role updated");
  }

  async function handleRemove(memberId: string, name: string) {
    setIsRemoving(true);
    const supabase = createClient();
    const result = await removeMember(supabase, memberId);
    setIsRemoving(false);
    if (result.error) {
      toast.error("Could not remove member", { description: result.error });
      return;
    }
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    setMemberToRemove(null);
    toast.success(`${name} removed from community`);
  }

  if (!community) return null;

  return (
    <div className="space-y-6">
      {canApprove ? <JoinRequestList showEmpty /> : null}
      <AppCard>
      <AppCardHeader>
        <AppCardTitle>Members ({members.length})</AppCardTitle>
      </AppCardHeader>
      <AppCardContent className="space-y-2">
        {isLoading && <Typography variant="body-sm" muted>Loading members...</Typography>}
        {members.map((member) => (
          <div
            key={member.id}
            className="flex flex-col gap-3 rounded-lg border border-border/50 p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarFallback>
                  {member.displayName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <Typography variant="body-sm" className="font-medium">
                  {member.displayName}
                </Typography>
                <Typography variant="caption" muted className="capitalize">
                  {member.role}
                  {member.joinedAt
                    ? ` · joined ${new Date(member.joinedAt).toLocaleDateString()}`
                    : ""}
                </Typography>
              </div>
            </div>

            {canManage && member.role !== "owner" && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="h-8 rounded-md border border-input bg-background px-2 text-body-sm"
                  value={member.role}
                  onChange={(e) =>
                    handleRoleChange(member.id, e.target.value as "admin" | "moderator" | "member")
                  }
                  aria-label={`Role for ${member.displayName}`}
                >
                  <option value="member">Member</option>
                  <option value="moderator">Moderator</option>
                  <option value="admin">Admin</option>
                </select>
                {canPerform(role, "members.remove") && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setMemberToRemove(member)}
                  >
                    Remove
                  </Button>
                )}
              </div>
            )}
          </div>
        ))}
      </AppCardContent>
      </AppCard>

      <ConfirmDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open) setMemberToRemove(null);
        }}
        title="Remove member?"
        description={
          memberToRemove
            ? `${memberToRemove.displayName} will lose access to this community.`
            : undefined
        }
        confirmLabel="Remove"
        variant="destructive"
        isLoading={isRemoving}
        onConfirm={() => {
          if (!memberToRemove) return;
          void handleRemove(memberToRemove.id, memberToRemove.displayName);
        }}
      />
    </div>
  );
}
