"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Building2, LogIn, SkipForward } from "lucide-react";

import { skipOnboardingAction } from "@/features/auth/application/actions/auth.actions";
import { OnboardingForm } from "@/features/auth/presentation/components/onboarding-form";
import { useAuth } from "@/features/auth/presentation/providers/auth-provider";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { Button } from "@/shared/components/atoms";
import { toast } from "@/shared/components/organisms";

type OnboardingMode = "choose" | "join";

export function OnboardingChooser() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [mode, setMode] = useState<OnboardingMode>("choose");
  const [isSkipping, setIsSkipping] = useState(false);

  async function handleSkip() {
    setIsSkipping(true);
    try {
      await skipOnboardingAction();
      await refresh();
      router.push(COMMUNITY_ROUTES.DASHBOARD);
      router.refresh();
    } catch {
      toast.error("Could not continue", { description: "Please try again." });
    } finally {
      setIsSkipping(false);
    }
  }

  if (mode === "join") {
    return (
      <div className="space-y-5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 px-0 font-semibold text-muted-foreground hover:text-foreground"
          onClick={() => setMode("choose")}
        >
          ← Back to options
        </Button>
        <OnboardingForm />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Link href={COMMUNITY_ROUTES.CREATE} className="block">
        <Button
          type="button"
          variant="outline"
          className="h-auto w-full justify-start gap-4 rounded-xl border-border px-4 py-4 text-left"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building2 className="size-5" />
          </span>
          <span>
            <span className="block text-sm font-bold text-foreground">Create Community</span>
            <span className="mt-0.5 block text-xs font-medium text-muted-foreground">
              Start a new neighborhood circle for your society or colony
            </span>
          </span>
        </Button>
      </Link>

      <Button
        type="button"
        variant="outline"
        className="h-auto w-full justify-start gap-4 rounded-xl border-border px-4 py-4 text-left"
        onClick={() => setMode("join")}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <LogIn className="size-5" />
        </span>
        <span>
          <span className="block text-sm font-bold text-foreground">Join Existing Community</span>
          <span className="mt-0.5 block text-xs font-medium text-muted-foreground">
            Request access to your local community with address verification
          </span>
        </span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        className="h-auto w-full justify-start gap-4 rounded-xl px-4 py-4 text-left"
        disabled={isSkipping}
        onClick={() => void handleSkip()}
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <SkipForward className="size-5" />
        </span>
        <span>
          <span className="block text-sm font-bold text-foreground">
            {isSkipping ? "Continuing..." : "Skip for Now"}
          </span>
          <span className="mt-0.5 block text-xs font-medium text-muted-foreground">
            Explore the app and join a community when you are ready
          </span>
        </span>
      </Button>
    </div>
  );
}
