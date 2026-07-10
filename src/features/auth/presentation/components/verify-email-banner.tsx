"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/features/auth/infrastructure/api/auth-client";
import { Button } from "@/shared/components/atoms";
import { toast } from "@/shared/components/organisms";

export function VerifyEmailBanner() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email");
  const [isLoading, setIsLoading] = useState(false);

  async function resend() {
    if (!email) return;
    setIsLoading(true);
    const { error } = await authClient.resendVerificationEmail(email);
    setIsLoading(false);

    if (error) {
      toast.error("Could not resend email", { description: error.message });
      return;
    }

    toast.success("Verification email resent");
  }

  return (
    <div className="space-y-4 text-center">
      <p className="text-body-sm text-muted-foreground">
        {email ? (
          <>
            We sent a verification link to <strong>{email}</strong>. Click the link to verify your
            account.
          </>
        ) : (
          "Check your inbox for a verification link to activate your account."
        )}
      </p>
      {email && (
        <Button variant="outline" onClick={resend} disabled={isLoading}>
          {isLoading ? "Sending..." : "Resend verification email"}
        </Button>
      )}
    </div>
  );
}
