"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  magicLinkSchema,
  phoneOtpRequestSchema,
  phoneOtpVerifySchema,
  type MagicLinkInput,
  type PhoneOtpRequestInput,
  type PhoneOtpVerifyInput,
} from "@/features/auth/schemas";
import { authClient } from "@/features/auth/infrastructure/api/auth-client";
import { Button, Input } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { toast } from "@/shared/components/organisms";

export function MagicLinkForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const form = useForm<MagicLinkInput>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: MagicLinkInput) {
    setIsLoading(true);
    const { error } = await authClient.signInWithMagicLink(values.email);
    setIsLoading(false);

    if (error) {
      toast.error("Could not send magic link", { description: error.message });
      return;
    }

    setSent(true);
    toast.success("Magic link sent", { description: "Check your email inbox." });
  }

  if (sent) {
    return (
      <p className="text-center text-body-sm text-muted-foreground">
        We sent a sign-in link to <strong>{form.getValues("email")}</strong>.
      </p>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <FormField label="Email" htmlFor="magic-email" error={form.formState.errors.email?.message}>
        <Input
          id="magic-email"
          type="email"
          placeholder="you@example.com"
          {...form.register("email")}
        />
      </FormField>
      <Button type="submit" variant="outline" className="w-full" disabled={isLoading}>
        {isLoading ? "Sending..." : "Send magic link"}
      </Button>
    </form>
  );
}

export function PhoneOtpForm() {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const phoneForm = useForm<PhoneOtpRequestInput>({
    resolver: zodResolver(phoneOtpRequestSchema),
    defaultValues: { phone: "" },
  });

  const otpForm = useForm<PhoneOtpVerifyInput>({
    resolver: zodResolver(phoneOtpVerifySchema),
    defaultValues: { phone: "", otp: "" },
  });

  async function sendOtp(values: PhoneOtpRequestInput) {
    setIsLoading(true);
    const { error } = await authClient.signInWithPhoneOtp(values.phone);
    setIsLoading(false);

    if (error) {
      toast.error("Could not send OTP", { description: error.message });
      return;
    }

    setPhone(values.phone);
    otpForm.setValue("phone", values.phone);
    setStep("otp");
    toast.success("OTP sent", { description: "Enter the 6-digit code from SMS." });
  }

  async function verifyOtp(values: PhoneOtpVerifyInput) {
    setIsLoading(true);
    const { error } = await authClient.verifyPhoneOtp(values.phone, values.otp);
    setIsLoading(false);

    if (error) {
      toast.error("Invalid OTP", { description: error.message });
      return;
    }

    toast.success("Phone verified!");
    router.push("/onboarding");
  }

  if (step === "otp") {
    return (
      <form onSubmit={otpForm.handleSubmit(verifyOtp)} className="space-y-4">
        <p className="text-body-sm text-muted-foreground">
          Code sent to <strong>{phone}</strong>
        </p>
        <FormField label="OTP" htmlFor="otp" error={otpForm.formState.errors.otp?.message}>
          <Input
            id="otp"
            inputMode="numeric"
            maxLength={6}
            placeholder="123456"
            {...otpForm.register("otp")}
          />
        </FormField>
        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? "Verifying..." : "Verify OTP"}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("phone")}>
          Change phone number
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={phoneForm.handleSubmit(sendOtp)} className="space-y-4">
      <FormField label="Phone" htmlFor="phone" error={phoneForm.formState.errors.phone?.message}>
        <Input
          id="phone"
          type="tel"
          placeholder="+919876543210"
          {...phoneForm.register("phone")}
        />
      </FormField>
      <Button type="submit" variant="outline" className="w-full" disabled={isLoading}>
        {isLoading ? "Sending..." : "Send OTP"}
      </Button>
    </form>
  );
}
