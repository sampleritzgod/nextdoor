"use client";

import { useState } from "react";

import { LoginForm } from "./login-form";
import { MagicLinkForm, PhoneOtpForm } from "./alt-auth-forms";
import { AuthDivider } from "./auth-divider";
import { OAuthButtons } from "./oauth-buttons";
import { Button } from "@/shared/components/atoms";
import { cn } from "@/shared/lib/utils";

type AuthTab = "email" | "phone" | "magic";

const tabs: { id: AuthTab; label: string }[] = [
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "magic", label: "Magic link" },
];

export function AuthTabs() {
  const [activeTab, setActiveTab] = useState<AuthTab>("email");

  return (
    <div className="space-y-5">
      <OAuthButtons />
      <AuthDivider />

      <div className="flex gap-1 rounded-xl border border-border bg-muted p-1">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            type="button"
            variant={activeTab === tab.id ? "secondary" : "ghost"}
            size="sm"
            className={cn(
              "h-9 flex-1 rounded-lg text-xs font-semibold",
              activeTab === tab.id && "bg-card text-foreground shadow-sm",
            )}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === "email" && <LoginForm />}
      {activeTab === "phone" && <PhoneOtpForm />}
      {activeTab === "magic" && <MagicLinkForm />}
    </div>
  );
}
