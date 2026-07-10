"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { completeOnboardingAction } from "@/features/auth/application/actions/auth.actions";
import { useAuth } from "@/features/auth/presentation/providers/auth-provider";
import { onboardingSchema, type OnboardingInput } from "@/features/auth/schemas";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { Button, Input } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { toast } from "@/shared/components/organisms";
import { createClient } from "@/shared/lib/supabase/client";

type CommunityOption = {
  id: string;
  name: string;
  city: string;
  state: string;
  pincode: string;
};

export function OnboardingForm() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [communities, setCommunities] = useState<CommunityOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      communityId: "",
      displayName: "",
      addressLine: "",
      unitNumber: "",
      pincode: "",
      message: "",
    },
  });

  useEffect(() => {
    async function loadCommunities() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let query = supabase
        .from("communities")
        .select("id, name, city, state, pincode")
        .eq("is_active", true)
        .eq("visibility", "public_discoverable")
        .order("name")
        .limit(100);

      if (user) {
        query = query.neq("owner_id", user.id);
      }

      const { data } = await query;

      if (data) setCommunities(data);

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .maybeSingle();

        if (profile?.display_name) {
          form.setValue("displayName", profile.display_name);
        }
      }
    }

    void loadCommunities();
  }, [form]);

  async function onSubmit(values: OnboardingInput) {
    setIsLoading(true);
    const result = await completeOnboardingAction(values);
    setIsLoading(false);

    if (result.error) {
      toast.error("Onboarding failed", { description: result.error });
      return;
    }

    toast.success("Join request submitted!");
    await refresh();
    router.push("/onboarding/pending");
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <FormField
        label="Your community"
        htmlFor="communityId"
        description="Select your neighborhood community"
        error={form.formState.errors.communityId?.message}
        required
      >
        <select
          id="communityId"
          className="flex h-11 w-full rounded-xl border border-border bg-card px-3 text-sm shadow-elevation-1 outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20"
          {...form.register("communityId")}
        >
          <option value="">Select your community</option>
          {communities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.city}, {c.state} ({c.pincode})
            </option>
          ))}
        </select>
      </FormField>

      <p className="text-sm text-muted-foreground">
        Can&apos;t find yours?{" "}
        <a
          href={COMMUNITY_ROUTES.SEARCH}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Search communities
        </a>
      </p>

      <FormField
        label="Display name"
        htmlFor="displayName"
        error={form.formState.errors.displayName?.message}
        required
      >
        <Input id="displayName" className="h-11 rounded-xl" {...form.register("displayName")} />
      </FormField>

      <FormField
        label="Address"
        htmlFor="addressLine"
        error={form.formState.errors.addressLine?.message}
        required
      >
        <Input
          id="addressLine"
          placeholder="Street, building, area"
          className="h-11 rounded-xl"
          {...form.register("addressLine")}
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="Flat / Unit (optional)"
          htmlFor="unitNumber"
          error={form.formState.errors.unitNumber?.message}
        >
          <Input
            id="unitNumber"
            placeholder="A-101"
            className="h-11 rounded-xl"
            {...form.register("unitNumber")}
          />
        </FormField>

        <FormField
          label="PIN code"
          htmlFor="pincode"
          description="If your community requires it"
          error={form.formState.errors.pincode?.message}
        >
          <Input
            id="pincode"
            inputMode="numeric"
            maxLength={6}
            placeholder="110001"
            className="h-11 rounded-xl"
            {...form.register("pincode")}
          />
        </FormField>
      </div>

      <Button
        type="submit"
        className="h-11 w-full rounded-xl text-sm font-semibold shadow-sm"
        disabled={isLoading}
      >
        {isLoading ? "Submitting..." : "Request to join"}
      </Button>
    </form>
  );
}
