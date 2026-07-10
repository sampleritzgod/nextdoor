"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  requestVerificationAction,
  updateNotificationPreferencesAction,
  updatePersonalInfoAction,
  updatePrivacySettingsAction,
} from "@/features/profile/application/actions/profile.actions";
import { useOwnProfile } from "@/features/profile/application/hooks/use-profile";
import {
  PROFILE_ROUTES,
  PROFILE_SETTINGS_TABS,
  PROFILE_VISIBILITY_OPTIONS,
  type ProfileSettingsTab,
} from "@/features/profile/domain/constants";
import {
  notificationPreferencesSchema,
  personalInfoSchema,
  privacySettingsSchema,
  type NotificationPreferencesInput,
  type PersonalInfoInput,
  type PrivacySettingsInput,
} from "@/features/profile/schemas";
import { TagInput } from "@/features/profile/presentation/components/tag-input";
import { SessionManager } from "@/features/auth/presentation/components/session-manager";
import { Button, Input, Label, Textarea, Typography } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import {
  AppCard,
  AppCardContent,
  PageLoading,
  toast,
} from "@/shared/components/organisms";
import { cn } from "@/shared/lib/utils";

function PersonalInfoTab({ onSuccess }: { onSuccess: () => void }) {
  const { data: profile } = useOwnProfile();
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<PersonalInfoInput>({
    resolver: zodResolver(personalInfoSchema),
    values: profile
      ? {
          displayName: profile.displayName,
          bio: profile.bio ?? "",
          occupation: profile.occupation ?? "",
          company: profile.company ?? "",
          website: profile.website ?? "",
          phone: profile.phone ?? "",
          addressLine: profile.addressLine ?? "",
          unitNumber: profile.unitNumber ?? "",
          skills: profile.skills,
          interests: profile.interests,
          languages: profile.languages,
          socialLinks: profile.socialLinks,
          emergencyContact: profile.emergencyContact,
        }
      : undefined,
  });

  const skills = useWatch({ control: form.control, name: "skills" }) ?? [];
  const interests = useWatch({ control: form.control, name: "interests" }) ?? [];
  const languages = useWatch({ control: form.control, name: "languages" }) ?? [];

  async function onSubmit(values: PersonalInfoInput) {
    setIsSaving(true);
    const result = await updatePersonalInfoAction(values);
    setIsSaving(false);

    if ("error" in result && result.error) {
      toast.error("Could not save", { description: result.error });
      return;
    }

    toast.success("Profile updated");
    onSuccess();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <FormField label="Display name" htmlFor="displayName" required error={form.formState.errors.displayName?.message}>
        <Input id="displayName" {...form.register("displayName")} />
      </FormField>

      <FormField label="Bio" htmlFor="bio" error={form.formState.errors.bio?.message}>
        <Textarea id="bio" rows={4} {...form.register("bio")} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Occupation" htmlFor="occupation">
          <Input id="occupation" {...form.register("occupation")} />
        </FormField>
        <FormField label="Company" htmlFor="company">
          <Input id="company" {...form.register("company")} />
        </FormField>
      </div>

      <FormField label="Website" htmlFor="website" error={form.formState.errors.website?.message}>
        <Input id="website" placeholder="https://" {...form.register("website")} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Phone" htmlFor="phone">
          <Input id="phone" {...form.register("phone")} />
        </FormField>
        <FormField label="Address" htmlFor="addressLine">
          <Input id="addressLine" {...form.register("addressLine")} />
        </FormField>
      </div>

      <FormField label="Unit / Flat" htmlFor="unitNumber">
        <Input id="unitNumber" {...form.register("unitNumber")} />
      </FormField>

      <TagInput
        label="Skills"
        value={skills}
        onChange={(tags) => form.setValue("skills", tags)}
        placeholder="Type and press Enter"
      />
      <TagInput
        label="Interests"
        value={interests}
        onChange={(tags) => form.setValue("interests", tags)}
      />
      <TagInput
        label="Languages"
        value={languages}
        onChange={(tags) => form.setValue("languages", tags)}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {(["twitter", "linkedin", "instagram", "facebook", "github"] as const).map((key) => (
          <FormField key={key} label={key.charAt(0).toUpperCase() + key.slice(1)} htmlFor={key}>
            <Input id={key} placeholder="https://" {...form.register(`socialLinks.${key}`)} />
          </FormField>
        ))}
      </div>

      <div className="rounded-lg border border-border p-4">
        <p className="mb-3 text-sm font-medium text-foreground">Emergency contact (private)</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Name" htmlFor="ec-name">
            <Input id="ec-name" {...form.register("emergencyContact.name")} />
          </FormField>
          <FormField label="Phone" htmlFor="ec-phone">
            <Input id="ec-phone" {...form.register("emergencyContact.phone")} />
          </FormField>
          <FormField label="Relationship" htmlFor="ec-rel" className="sm:col-span-2">
            <Input id="ec-rel" {...form.register("emergencyContact.relationship")} />
          </FormField>
        </div>
      </div>

      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}

function PrivacyTab({ onSuccess }: { onSuccess: () => void }) {
  const { data: profile } = useOwnProfile();
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<PrivacySettingsInput>({
    resolver: zodResolver(privacySettingsSchema),
    values: profile
      ? {
          profileVisibility: profile.profileVisibility,
          ...profile.privacySettings,
        }
      : undefined,
  });

  async function onSubmit(values: PrivacySettingsInput) {
    setIsSaving(true);
    const result = await updatePrivacySettingsAction(values);
    setIsSaving(false);

    if ("error" in result && result.error) {
      toast.error("Could not save privacy settings", { description: result.error });
      return;
    }

    toast.success("Privacy settings updated");
    onSuccess();
  }

  const toggles = [
    { key: "show_bio" as const, label: "Show bio" },
    { key: "show_occupation" as const, label: "Show occupation" },
    { key: "show_company" as const, label: "Show company" },
    { key: "show_website" as const, label: "Show website" },
    { key: "show_phone" as const, label: "Show phone" },
    { key: "show_email" as const, label: "Show email" },
    { key: "show_social_links" as const, label: "Show social links" },
    { key: "show_skills" as const, label: "Show skills" },
    { key: "show_interests" as const, label: "Show interests" },
    { key: "show_languages" as const, label: "Show languages" },
    { key: "show_activity" as const, label: "Show activity score" },
    { key: "show_badges" as const, label: "Show badges" },
    { key: "show_reputation" as const, label: "Show reputation" },
    { key: "show_cover" as const, label: "Show cover photo" },
  ];

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-3">
        <Label>Profile visibility</Label>
        {PROFILE_VISIBILITY_OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3"
          >
            <input
              type="radio"
              value={option.value}
              className="mt-1"
              {...form.register("profileVisibility")}
            />
            <div>
              <Typography variant="body-sm" className="font-medium text-foreground">
                {option.label}
              </Typography>
              <Typography variant="caption" muted>
                {option.description}
              </Typography>
            </div>
          </label>
        ))}
      </div>

      <div className="space-y-2">
        <Label>Field visibility</Label>
        <div className="grid gap-2 sm:grid-cols-2">
          {toggles.map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2 rounded-md border border-border p-2.5">
              <input type="checkbox" className="size-4 accent-primary" {...form.register(key)} />
              <span className="text-body-sm text-foreground">{label}</span>
            </label>
          ))}
        </div>
      </div>

      <Button type="submit" disabled={isSaving}>
        {isSaving ? "Saving..." : "Save privacy settings"}
      </Button>
    </form>
  );
}

function SecurityTab() {
  const { data: profile } = useOwnProfile();
  const [isRequesting, setIsRequesting] = useState(false);
  const [isSavingNotifications, setIsSavingNotifications] = useState(false);

  const stored = (profile?.privacySettings as unknown as Record<string, NotificationPreferencesInput>)?.notifications;

  const notificationForm = useForm<NotificationPreferencesInput>({
    resolver: zodResolver(notificationPreferencesSchema),
    defaultValues: stored ?? {
      emailDigest: true,
      postReplies: true,
      marketplaceMessages: true,
      eventReminders: true,
      communityAnnouncements: true,
      safetyAlerts: true,
    },
  });

  async function handleVerification() {
    setIsRequesting(true);
    const result = await requestVerificationAction();
    setIsRequesting(false);

    if ("error" in result && result.error) {
      toast.error("Verification request failed", { description: result.error });
      return;
    }

    toast.success("Verification request submitted");
  }

  async function onSubmitNotifications(values: NotificationPreferencesInput) {
    setIsSavingNotifications(true);
    const result = await updateNotificationPreferencesAction(values);
    setIsSavingNotifications(false);

    if ("error" in result && result.error) {
      toast.error("Could not save", { description: result.error });
      return;
    }

    toast.success("Notification preferences saved");
  }

  const notificationFields = [
    { key: "emailDigest" as const, label: "Weekly email digest" },
    { key: "postReplies" as const, label: "Post replies" },
    { key: "marketplaceMessages" as const, label: "Marketplace messages" },
    { key: "eventReminders" as const, label: "Event reminders" },
    { key: "communityAnnouncements" as const, label: "Community announcements" },
    { key: "safetyAlerts" as const, label: "Safety alerts" },
  ];

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Typography variant="body-sm" className="font-medium text-foreground">
          Profile verification
        </Typography>
        <Typography variant="body-sm" muted>
          Status: <span className="capitalize text-foreground">{profile?.verificationStatus ?? "unverified"}</span>
        </Typography>
        {profile?.verificationStatus !== "verified" && profile?.verificationStatus !== "pending" && (
          <Button onClick={handleVerification} disabled={isRequesting}>
            {isRequesting ? "Submitting..." : "Request verification"}
          </Button>
        )}
      </div>

      <form onSubmit={notificationForm.handleSubmit(onSubmitNotifications)} className="space-y-3">
        <Typography variant="body-sm" className="font-medium text-foreground">
          Notifications
        </Typography>
        {notificationFields.map(({ key, label }) => (
          <label
            key={key}
            className="flex items-center justify-between rounded-lg border border-border p-3"
          >
            <span className="text-body-sm text-foreground">{label}</span>
            <input type="checkbox" className="size-4 accent-primary" {...notificationForm.register(key)} />
          </label>
        ))}
        <Button type="submit" disabled={isSavingNotifications}>
          {isSavingNotifications ? "Saving..." : "Save notification preferences"}
        </Button>
      </form>

      <div className="space-y-3">
        <Typography variant="body-sm" className="font-medium text-foreground">
          Active sessions
        </Typography>
        <SessionManager />
      </div>
    </div>
  );
}

export function ProfileSettingsShell() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = (searchParams.get("tab") as ProfileSettingsTab) || "personal";
  const { isLoading, refetch } = useOwnProfile();

  function setTab(tab: ProfileSettingsTab) {
    router.push(`${PROFILE_ROUTES.SETTINGS}?tab=${tab}`);
  }

  if (isLoading) return <PageLoading message="Loading settings..." />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Typography variant="heading-md">Profile Settings</Typography>
        <Typography variant="body-sm" muted className="mt-1">
          Manage your personal info, privacy, and preferences
        </Typography>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        <nav
          className="flex gap-2 overflow-x-auto lg:w-48 lg:flex-col lg:overflow-visible"
          aria-label="Profile settings"
        >
          {PROFILE_SETTINGS_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isSelected ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-2 text-left text-body-sm transition-colors",
                  isSelected
                    ? "bg-primary font-medium text-primary-foreground"
                    : "text-foreground hover:bg-muted",
                )}
                onClick={() => setTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1" aria-labelledby={`settings-panel-${activeTab}`}>
          <AppCard>
            <AppCardContent className="p-4 sm:p-6" id={`settings-panel-${activeTab}`}>
              {activeTab === "personal" && <PersonalInfoTab onSuccess={() => void refetch()} />}
              {activeTab === "privacy" && <PrivacyTab onSuccess={() => void refetch()} />}
              {activeTab === "security" && <SecurityTab />}
            </AppCardContent>
          </AppCard>
        </div>
      </div>
    </div>
  );
}
