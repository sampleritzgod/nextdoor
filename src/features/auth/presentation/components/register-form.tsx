"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { registerSchema, type RegisterInput } from "@/features/auth/schemas";
import { authClient } from "@/features/auth/infrastructure/api/auth-client";
import { Button, Input } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { toast } from "@/shared/components/organisms";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";

export function RegisterForm() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: RegisterInput) {
    setIsLoading(true);
    const { data, error } = await authClient.signUpWithEmail(
      values.email,
      values.password,
      values.displayName,
    );

    if (error) {
      toast.error("Registration failed", { description: error.message });
      setIsLoading(false);
      return;
    }

    if (data.user && !data.session) {
      toast.success("Check your email", {
        description: "We sent a verification link to complete your signup.",
      });
      router.push(`${AUTH_ROUTES.VERIFY_EMAIL}?email=${encodeURIComponent(values.email)}`);
      return;
    }

    toast.success("Account created!");
    router.push(AUTH_ROUTES.ONBOARDING);
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
      <FormField
        label="Full name"
        htmlFor="displayName"
        error={form.formState.errors.displayName?.message}
      >
        <Input
          id="displayName"
          autoComplete="name"
          placeholder="Your name"
          className="h-11 rounded-xl"
          {...form.register("displayName")}
        />
      </FormField>

      <FormField label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          className="h-11 rounded-xl"
          {...form.register("email")}
        />
      </FormField>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="Password"
          htmlFor="password"
          error={form.formState.errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            className="h-11 rounded-xl"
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
            placeholder="••••••••"
            className="h-11 rounded-xl"
            {...form.register("confirmPassword")}
          />
        </FormField>
      </div>

      <Button type="submit" className="h-11 w-full rounded-xl font-semibold" disabled={isLoading}>
        {isLoading ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
