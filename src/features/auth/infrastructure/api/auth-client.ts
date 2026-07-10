"use client";

import type { Provider } from "@supabase/supabase-js";

import { createClient } from "@/shared/lib/supabase/client";
import { env } from "@/shared/lib/env";

function getRedirectUrl(path = "/auth/callback") {
  return `${env.NEXT_PUBLIC_APP_URL}${path}`;
}

export const authClient = {
  signInWithEmail(email: string, password: string) {
    const supabase = createClient();
    return supabase.auth.signInWithPassword({ email, password });
  },

  signUpWithEmail(email: string, password: string, displayName: string) {
    const supabase = createClient();
    return supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getRedirectUrl("/auth/callback?next=/verify-email"),
        data: { full_name: displayName },
      },
    });
  },

  signInWithGoogle() {
    const supabase = createClient();
    return supabase.auth.signInWithOAuth({
      provider: "google" satisfies Provider,
      options: {
        redirectTo: getRedirectUrl("/auth/callback?next=/onboarding"),
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
  },

  signInWithMagicLink(email: string) {
    const supabase = createClient();
    return supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: getRedirectUrl("/auth/callback?next=/onboarding"),
        shouldCreateUser: true,
      },
    });
  },

  signInWithPhoneOtp(phone: string) {
    const supabase = createClient();
    return supabase.auth.signInWithOtp({
      phone,
      options: { shouldCreateUser: true },
    });
  },

  verifyPhoneOtp(phone: string, token: string) {
    const supabase = createClient();
    return supabase.auth.verifyOtp({ phone, token, type: "sms" });
  },

  sendPasswordResetEmail(email: string) {
    const supabase = createClient();
    return supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getRedirectUrl("/auth/callback?next=/reset-password"),
    });
  },

  updatePassword(password: string) {
    const supabase = createClient();
    return supabase.auth.updateUser({ password });
  },

  resendVerificationEmail(email: string) {
    const supabase = createClient();
    return supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: getRedirectUrl("/auth/callback?next=/verify-email") },
    });
  },

  signOut() {
    const supabase = createClient();
    return supabase.auth.signOut();
  },

  signOutGlobal() {
    const supabase = createClient();
    return supabase.auth.signOut({ scope: "global" });
  },

  getSession() {
    const supabase = createClient();
    return supabase.auth.getSession();
  },

  onAuthStateChange(
    callback: Parameters<ReturnType<typeof createClient>["auth"]["onAuthStateChange"]>[0],
  ) {
    const supabase = createClient();
    return supabase.auth.onAuthStateChange(callback);
  },
};
