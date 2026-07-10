"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { loginSchema, type LoginInput } from "@/features/auth/schemas";
import { authClient } from "@/features/auth/infrastructure/api/auth-client";
import { Button, Input } from "@/shared/components/atoms";
import { FormField } from "@/shared/components/molecules";
import { toast } from "@/shared/components/organisms";
import { AUTH_ROUTES } from "@/features/auth/domain/constants";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginInput) {
    setIsLoading(true);
    const { error } = await authClient.signInWithEmail(values.email, values.password);

    if (error) {
      toast.error("Sign in failed", { description: error.message });
      setIsLoading(false);
      return;
    }

    toast.success("Welcome back!");
    const redirect = searchParams.get("redirect") ?? "/feed";
    router.push(redirect);
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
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

      <FormField
        label="Password"
        htmlFor="password"
        error={form.formState.errors.password?.message}
      >
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          className="h-11 rounded-xl"
          {...form.register("password")}
        />
      </FormField>

      <div className="flex justify-end">
        <Link
          href={AUTH_ROUTES.FORGOT_PASSWORD}
          className="text-sm font-semibold text-primary hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <Button type="submit" className="h-11 w-full rounded-xl font-semibold" disabled={isLoading}>
        {isLoading ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
