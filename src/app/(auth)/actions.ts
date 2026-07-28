"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { extractEmailDomain } from "@/lib/auth/email-domain";
import { getAllowedEmailDomains } from "@/lib/env";

export type ActionState = { error?: string; notice?: string };

const SIGNUP_RATE_LIMIT_PER_HOUR = 5;

function siteUrl() {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

function authCallbackUrl(next: string) {
  const url = new URL("/auth/callback", siteUrl());
  url.searchParams.set("next", next.startsWith("/") ? next : "/listings");
  return url.toString();
}

async function isDomainInSchools(domain: string): Promise<boolean> {
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("schools")
      .select("id")
      .eq("email_domain", domain)
      .maybeSingle();
    if (error) throw error;
    return !!data;
  } catch {
    // If admin client isn't configured (missing service role), fall back to
    // the env-driven allowlist so dev is still usable.
    return getAllowedEmailDomains().includes(domain);
  }
}

export async function signupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const domain = extractEmailDomain(email);
  if (!domain) {
    return { error: "That doesn't look like a valid email." };
  }

  // Server-side allowlist check BEFORE calling auth.signUp.
  const envAllowed = getAllowedEmailDomains();
  const allowed = envAllowed.includes(domain) || (await isDomainInSchools(domain));
  if (!allowed) {
    return {
      error: `Only emails from approved schools can sign up. ${domain} is not on the list.`,
    };
  }

  // Rate limit: try the DB-backed counter; skip silently if unavailable.
  try {
    const admin = createSupabaseAdminClient();
    const { data: count } = await admin.rpc("rate_limit_hit", {
      p_bucket: "signup",
      p_subject: email,
      p_window_seconds: 3600,
    });
    if (typeof count === "number" && count > SIGNUP_RATE_LIMIT_PER_HOUR) {
      return { error: "Too many signup attempts. Try again in an hour." };
    }
  } catch {
    // no-op
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: authCallbackUrl("/listings"),
    },
  });

  if (error) {
    return { error: friendlySupabaseError(error.message) };
  }

  redirect(`/verify-email?email=${encodeURIComponent(email)}`);
}

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/listings");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: friendlySupabaseError(error.message) };
  }

  redirect(next.startsWith("/") ? next : "/listings");
}

export async function logoutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function resendVerificationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return { error: "Missing email." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: authCallbackUrl("/listings") },
  });
  if (error) return { error: friendlySupabaseError(error.message) };
  return { notice: "Verification email sent. Check your inbox." };
}

export async function forgotPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) return { error: "Enter your email." };

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: authCallbackUrl("/reset-password"),
  });
  // Always show a generic success message to avoid leaking whether the email
  // is registered.
  return { notice: "If an account exists for that email, a reset link is on the way." };
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: friendlySupabaseError(error.message) };

  redirect("/listings");
}

function friendlySupabaseError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login")) return "Email or password is incorrect.";
  if (lower.includes("email not confirmed")) {
    return "Please verify your email before logging in. Check your inbox.";
  }
  if (lower.includes("auth session missing")) {
    return "This link is no longer valid. Open the latest email and try again.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "An account with that email already exists. Try logging in instead.";
  }
  if (lower.includes("rate limit")) return "Too many attempts. Wait a bit and try again.";
  return message;
}
