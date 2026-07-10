"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { createCommunityAction, syncOwnedCommunityAction } from "@/features/communities/application/actions/community.actions";
import { useAuth } from "@/features/auth/presentation/providers/auth-provider";
import { useCommunityStore } from "@/features/communities/application/stores/community-store";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { fetchCommunity } from "@/features/communities/infrastructure/api/communities-repository";
import {
  createCommunitySchema,
  type CreateCommunityInput,
} from "@/features/communities/schemas";
import { Button, Input, Label, Textarea, Typography } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { toast } from "@/shared/components/organisms";
import { cn } from "@/shared/lib/utils";
import { createClient } from "@/shared/lib/supabase/client";

export function CreateCommunityForm() {
  const router = useRouter();
  const { refresh } = useAuth();
  const { setCurrentCommunity, setUserRole } = useCommunityStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<CreateCommunityInput>({
    resolver: zodResolver(createCommunitySchema),
    defaultValues: {
      name: "",
      city: "",
      state: "",
      pincode: "",
      description: "",
      visibility: "private",
      rules: "",
    },
  });

  const visibility = useWatch({ control: form.control, name: "visibility", defaultValue: "private" });

  async function onSubmit(values: CreateCommunityInput) {
    setIsSubmitting(true);
    try {
      const result = await createCommunityAction(values);

      if (result.error) {
        const missingSchema =
          /could not find|PGRST205|schema cache|function .* does not exist|HOTFIX-create-community/i.test(
            result.error,
          );
        toast.error("Could not create community", {
          description: missingSchema
            ? "Database needs the create-community hotfix. Run scripts/HOTFIX-create-community.sql in Supabase."
            : result.error,
        });
        return;
      }

      toast.success("Community created!", {
        description: "You are now the owner. Invite your neighbors to join.",
      });

      const communityId = result.communityId;
      if (!communityId) {
        toast.error("Community was created but could not be loaded. Refresh the page.");
        return;
      }

      await syncOwnedCommunityAction();
      await refresh();

      const supabase = createClient();
      const community = await fetchCommunity(supabase, communityId);
      if (community) {
        setCurrentCommunity(community);
        setUserRole("owner");
      }

      router.push(COMMUNITY_ROUTES.DASHBOARD);
      router.refresh();
    } catch (error) {
      toast.error("Could not create community", {
        description: error instanceof Error ? error.message : "Unexpected error",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <FormField label="Community name" htmlFor="name" error={form.formState.errors.name?.message} required>
        <Input id="name" placeholder="Green Park Society" className="h-11" {...form.register("name")} />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="City" htmlFor="city" error={form.formState.errors.city?.message} required>
          <Input id="city" className="h-11" {...form.register("city")} />
        </FormField>
        <FormField label="State" htmlFor="state" error={form.formState.errors.state?.message} required>
          <Input id="state" className="h-11" {...form.register("state")} />
        </FormField>
      </div>

      <FormField label="PIN code" htmlFor="pincode" error={form.formState.errors.pincode?.message} required>
        <Input
          id="pincode"
          inputMode="numeric"
          maxLength={6}
          placeholder="110001"
          className="h-11"
          {...form.register("pincode")}
        />
      </FormField>

      <FormField label="Description" htmlFor="description" error={form.formState.errors.description?.message}>
        <Textarea id="description" rows={3} {...form.register("description")} />
      </FormField>

      <FormField label="Community rules" htmlFor="rules" error={form.formState.errors.rules?.message}>
        <Textarea
          id="rules"
          rows={4}
          placeholder="Be respectful. No spam. Verify listings before buying."
          {...form.register("rules")}
        />
      </FormField>

      <div className="space-y-3">
        <Label className="text-sm font-semibold text-foreground">Visibility</Label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 transition-colors duration-150",
              visibility === "private"
                ? "border-primary"
                : "border-border hover:border-input hover:bg-muted",
            )}
          >
            <input type="radio" value="private" className="mt-1 accent-primary" {...form.register("visibility")} />
            <div className="space-y-1">
              <Typography variant="body-sm" className="font-semibold text-foreground">
                Private
              </Typography>
              <Typography variant="caption" className="leading-relaxed text-muted-foreground">
                Only members can see content. Not listed in search.
              </Typography>
            </div>
          </label>
          <label
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 transition-colors duration-150",
              visibility === "public_discoverable"
                ? "border-primary"
                : "border-border hover:border-input hover:bg-muted",
            )}
          >
            <input
              type="radio"
              value="public_discoverable"
              className="mt-1 accent-primary"
              {...form.register("visibility")}
            />
            <div className="space-y-1">
              <Typography variant="body-sm" className="font-semibold text-foreground">
                Discoverable
              </Typography>
              <Typography variant="caption" className="leading-relaxed text-muted-foreground">
                Appears in search. Membership still requires approval.
              </Typography>
            </div>
          </label>
        </div>
      </div>

      <Button type="submit" className="h-11 w-full rounded-lg font-semibold" disabled={isSubmitting}>
        {isSubmitting ? "Creating..." : "Create Community"}
      </Button>
    </form>
  );
}
