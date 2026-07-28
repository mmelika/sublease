import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type SupportedEmailOtpType =
  | "signup"
  | "invite"
  | "magiclink"
  | "recovery"
  | "email_change"
  | "email";

const SUPPORTED_EMAIL_OTP_TYPES = new Set<SupportedEmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function isSupportedEmailOtpType(value: string): value is SupportedEmailOtpType {
  return SUPPORTED_EMAIL_OTP_TYPES.has(value as SupportedEmailOtpType);
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const next = url.searchParams.get("next") ?? "/listings";
  const safeNext = next.startsWith("/") ? next : "/listings";

  const supabase = await createSupabaseServerClient();
  let errorMessage = "missing_code";

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    errorMessage = error?.message ?? "";
  } else if (tokenHash && type && isSupportedEmailOtpType(type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    errorMessage = error?.message ?? "";
  }

  if (errorMessage) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(errorMessage)}`, url.origin),
    );
  }

  return NextResponse.redirect(new URL(safeNext, url.origin));
}
