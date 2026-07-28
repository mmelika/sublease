import { NextResponse, type NextRequest } from "next/server";
import { updateSupabaseSession } from "@/lib/supabase/middleware";

const PROTECTED_PREFIXES = [
  "/u",
  "/listings/new",
  "/my-listings",
  "/messages",
  "/settings",
  "/admin",
];

const AUTH_ONLY_PREFIXES = ["/login", "/signup"];

export async function proxy(request: NextRequest) {
  // Skip entirely until Supabase env is wired — keeps dev usable while
  // waiting for the user to fill in .env.local.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.next();
  }

  const { response, user } = await updateSupabaseSession(request);
  const { pathname } = request.nextUrl;

  const needsAuth = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  if (needsAuth && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  const isAuthPage = AUTH_ONLY_PREFIXES.some((p) => pathname.startsWith(p));
  if (isAuthPage && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/listings";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Run on everything except static assets, images, and favicon.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
