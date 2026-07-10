"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from "@/features/auth/schemas";
import { authClient } from "@/features/auth/infrastructure/api/auth-client";
import { Button, Input } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { toast } from "@/shared/components/organisms";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";

export function ForgotPasswordForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordInput) {
    setIsLoading(true);
    const { error } = await authClient.sendPasswordResetEmail(values.email);
    setIsLoading(false);

    if (error) {
      toast.error("Could not send reset email", { description: error.message });
      return;
    }

    setSent(true);
    toast.success("Reset email sent");
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-body-sm text-muted-foreground">
          If an account exists for <strong>{form.getValues("email")}</strong>, you will receive a
          password reset link shortly.
        </p>
        <Link href={AUTH_ROUTES.LOGIN}>
          <Button variant="outline" className="w-full">
            Back to sign in
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <FormField label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          {...form.register("email")}
        />
      </FormField>
      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? "Sending..." : "Send reset link"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);

  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordInput) {
    setIsLoading(true);
    const { error } = await authClient.updatePassword(values.password);
    setIsLoading(false);

    if (error) {
      toast.error("Could not reset password", { description: error.message });
      return;
    }

    setDone(true);
    toast.success("Password updated");
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-body-sm text-muted-foreground">
          Your password has been updated successfully.
        </p>
        <Link href={AUTH_ROUTES.LOGIN}>
          <Button className="w-full">Sign in</Button>
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <FormField
        label="New password"
        htmlFor="password"
        error={form.formState.errors.password?.message}
      >
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          {...form.register("password")}
        />
      </FormField>
      <FormField
        label="Confirm password"
        htmlFor="confirmPassword"
        error={form.formState.errors.confirmPassword?.message}
      >
        <Input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          {...form.register("confirmPassword")}
        />
      </FormField>
      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? "Updating..." : "Update password"}
      </Button>
    </form>
  );
}
