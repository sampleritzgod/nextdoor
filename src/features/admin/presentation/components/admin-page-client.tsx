"use client";

import {
  AlertTriangle,
  CheckCircle,
  Settings,
  Shield,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";

import {
  useCommunityDashboard,
  useCurrentCommunity,
  usePendingJoinRequests,
} from "@/features/communities/application/hooks/use-community";
import { JoinRequestList } from "@/features/communities/presentation/components/join-request-list";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { ContentLoading } from "@/shared/components/organisms";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";

export function AdminPageClient() {
  const { community, role, isLoading } = useCurrentCommunity();
  const { data: stats, isLoading: statsLoading } = useCommunityDashboard();
  const { requests } = usePendingJoinRequests();

  const isAdmin = role === "owner" || role === "admin";

  if (isLoading || statsLoading) {
    return <ContentLoading variant="list" count={3} />;
  }

  if (!community) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center text-sm text-muted-foreground">
        Join or create a community to access administration tools.
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center text-sm text-muted-foreground">
        You need admin access to view community administration.
      </div>
    );
  }

  const metrics = [
    {
      label: "Pending Requests",
      value: String(stats?.pendingRequests ?? requests.length),
      icon: UserCheck,
      color: "text-amber-600 bg-amber-500/10 dark:text-amber-400",
    },
    {
      label: "Members",
      value: String(stats?.memberCount ?? community.memberCount),
      icon: Users,
      color: "text-primary bg-primary/10",
    },
    {
      label: "Posts (7d)",
      value: String(stats?.postsThisWeek ?? 0),
      icon: AlertTriangle,
      color: "text-blue-600 bg-blue-500/10 dark:text-blue-400",
    },
    {
      label: "Active Listings",
      value: String(stats?.activeListings ?? 0),
      icon: Shield,
      color: "text-emerald-600 bg-emerald-500/10 dark:text-emerald-400",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Community Administration</h1>
          <p className="mt-1 text-body-sm text-muted-foreground">
            Manage {community.name} — members, invites, and community settings
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href={COMMUNITY_ROUTES.MEMBERS}>
            <Button variant="outline" className="h-9 gap-1.5 rounded-lg border-border bg-background font-semibold">
              <Settings className="size-4" />
              Manage Members
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {metrics.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="rounded-xl border border-border bg-card shadow-xs">
              <CardContent className="flex items-center gap-3 p-4">
                <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg shadow-xs ${item.color}`}>
                  <Icon className="size-4.5" />
                </div>
                <div>
                  <p className="text-body-md font-extrabold text-foreground">{item.value}</p>
                  <p className="mt-0.5 text-caption font-semibold text-muted-foreground">{item.label}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="rounded-xl border border-border bg-card shadow-xs md:col-span-2">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base font-bold text-foreground">Pending Join Requests</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            {requests.length > 0 ? (
              <JoinRequestList />
            ) : (
              <p className="text-sm text-muted-foreground">No pending join requests right now.</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base font-bold text-foreground">Community Access</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            <div className="space-y-1 text-body-sm font-semibold">
              <span className="text-caption text-muted-foreground">Invite Code</span>
              <div className="mt-1 flex items-center justify-between rounded-lg border border-border bg-secondary p-2.5 font-bold tracking-widest text-foreground">
                <span>{community.inviteCode}</span>
                <Badge variant="outline" className="text-[10px] uppercase">
                  Active
                </Badge>
              </div>
            </div>
            <div className="space-y-1 pt-2 text-body-sm font-semibold">
              <span className="text-caption text-muted-foreground">Visibility</span>
              <div className="mt-1 flex items-center gap-2 text-xs font-bold text-primary">
                <CheckCircle className="size-4" />
                <span className="capitalize">{community.visibility.replace("_", " ")}</span>
              </div>
            </div>
            <Link href={COMMUNITY_ROUTES.INVITES}>
              <Button size="sm" className="mt-2 w-full rounded-lg font-semibold">
                Manage Invites
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

    </div>
  );
}
