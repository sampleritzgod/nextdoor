"use client";

import { MapPin, Search, UserPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { useCommunitySearch } from "@/features/communities/application/hooks/use-community-search";
import { useAuth } from "@/features/auth/presentation/providers/auth-provider";
import { requestJoinCommunity } from "@/features/communities/infrastructure/api/communities-repository";
import { CommunityBadge } from "@/features/communities/presentation/components/community-badge";
import type { Community } from "@/features/communities/domain";
import { Button, Input, Typography } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { AppCard, AppCardContent, toast } from "@/shared/components/organisms";
import { createClient } from "@/shared/lib/supabase/client";

function CommunityResultCard({
  community,
  requestType,
  currentUserId,
  onRequested,
}: {
  community: Community;
  requestType: "join" | "switch";
  currentUserId?: string;
  onRequested: () => void;
}) {
  const [pincode, setPincode] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isOwner = Boolean(currentUserId && community.ownerId === currentUserId);

  async function handleRequest() {
    if (isOwner) {
      toast.error("You already own this community", {
        description: "Go to your dashboard to manage it.",
      });
      return;
    }
    if (community.requiresPinVerification && !/^\d{6}$/.test(pincode)) {
      toast.error("Enter the community PIN code to verify your location");
      return;
    }

    setIsSubmitting(true);
    const supabase = createClient();
    const result = await requestJoinCommunity(
      supabase,
      community.id,
      message || undefined,
      pincode || undefined,
      requestType,
    );
    setIsSubmitting(false);

    if (result.error) {
      toast.error("Request failed", { description: result.error });
      return;
    }

    toast.success(
      requestType === "switch" ? "Switch request submitted" : "Join request submitted",
      { description: "An admin will review your request shortly." },
    );
    onRequested();
  }

  return (
    <AppCard>
      <AppCardContent className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <Typography variant="body-sm" className="font-semibold text-foreground">
              {community.name}
            </Typography>
            <Typography variant="caption" muted className="mt-1 flex items-center gap-1">
              <MapPin className="size-3" aria-hidden />
              {community.city}, {community.state} · PIN {community.pincode}
            </Typography>
          </div>
          <CommunityBadge community={community} />
        </div>

        {community.description && (
          <Typography variant="body-sm" muted className="line-clamp-2">
            {community.description}
          </Typography>
        )}

        {isOwner && (
          <Typography variant="body-sm" className="rounded-lg bg-muted px-3 py-2 text-muted-foreground">
            You created this community. Open your dashboard to manage it.
          </Typography>
        )}

        {community.requiresPinVerification && !isOwner && (
          <FormField label="PIN code verification" htmlFor={`pin-${community.id}`}>
            <Input
              id={`pin-${community.id}`}
              inputMode="numeric"
              maxLength={6}
              placeholder="Enter community PIN"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
            />
          </FormField>
        )}

        {!isOwner && (
          <>
            <Input
              placeholder="Optional message to admins"
              aria-label="Optional message to admins"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />

            <Button size="sm" className="w-full" disabled={isSubmitting} onClick={handleRequest}>
              <UserPlus className="size-4" aria-hidden />
              {isSubmitting
                ? "Submitting..."
                : requestType === "switch"
                  ? "Request to Switch"
                  : "Request to Join"}
            </Button>
          </>
        )}
      </AppCardContent>
    </AppCard>
  );
}

export function CommunitySearch() {
  const { session } = useAuth();
  const currentUserId = session?.user?.id;
  const searchParams = useSearchParams();
  const defaultTab = searchParams.get("tab") === "switch" ? "switch" : "join";

  const [query, setQuery] = useState("");
  const [pincode, setPincode] = useState("");
  const [city, setCity] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [requestType, setRequestType] = useState<"join" | "switch">(defaultTab);
  const [submitted, setSubmitted] = useState(false);

  const { data: results = [], isLoading, refetch } = useCommunitySearch(
    { query, pincode, city, inviteCode },
    submitted,
  );
  const joinableResults = results.filter((community) => community.ownerId !== currentUserId);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    void refetch();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-2 border-b border-border pb-6">
        <Typography variant="heading-md" className="text-foreground">
          Find your community
        </Typography>
        <Typography variant="body-md" muted>
          Search by name, PIN code, city, or invite code. All communities are private by default.
        </Typography>
      </div>

      <div className="flex gap-2">
        <Button
          variant={requestType === "join" ? "default" : "outline"}
          size="sm"
          onClick={() => setRequestType("join")}
        >
          Join Community
        </Button>
        <Button
          variant={requestType === "switch" ? "default" : "outline"}
          size="sm"
          onClick={() => setRequestType("switch")}
        >
          Switch Community
        </Button>
      </div>

      <form onSubmit={handleSearch} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Community name" htmlFor="search-query">
          <Input
            id="search-query"
            placeholder="Green Park Society"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </FormField>
        <FormField label="PIN code" htmlFor="search-pincode">
          <Input
            id="search-pincode"
            inputMode="numeric"
            maxLength={6}
            placeholder="110001"
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
          />
        </FormField>
        <FormField label="City" htmlFor="search-city">
          <Input id="search-city" value={city} onChange={(e) => setCity(e.target.value)} />
        </FormField>
        <FormField label="Invite code" htmlFor="search-invite">
          <Input
            id="search-invite"
            placeholder="ABC12345"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
          />
        </FormField>
        <div className="sm:col-span-2">
          <Button type="submit" className="w-full sm:w-auto">
            <Search className="size-4" aria-hidden />
            Search Communities
          </Button>
        </div>
      </form>

      {isLoading && (
        <Typography variant="body-sm" muted>
          Searching...
        </Typography>
      )}

      {!isLoading && submitted && joinableResults.length === 0 && (
        <Typography variant="body-sm" muted>
          No communities found. Try a different search or create a new one.
        </Typography>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {joinableResults.map((community) => (
          <CommunityResultCard
            key={community.id}
            community={community}
            requestType={requestType}
            currentUserId={currentUserId}
            onRequested={() => refetch()}
          />
        ))}
      </div>
    </div>
  );
}
