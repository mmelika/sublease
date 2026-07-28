import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

// Vercel Cron hits this nightly. We flip any still-"active" listing whose
// sublease window has ended to "expired". Paused/filled listings keep their
// owner-chosen status.
//
// Auth: Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`. For local /
// dev invocation, also allow a matching `x-cron-secret` header.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // No secret configured -> only allow if we're on localhost for dev safety.
    return process.env.NODE_ENV !== "production";
  }
  const header = request.headers.get("authorization");
  if (header === `Bearer ${secret}`) return true;
  if (request.headers.get("x-cron-secret") === secret) return true;
  return false;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data, error } = await admin
    .from("listings")
    .update({ status: "expired" })
    .eq("status", "active")
    .lt("sublease_end", today)
    .select("id");

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 },
    );
  }

  // Also prune stale rate-limit rows (older than 7 days).
  try {
    await admin.rpc("rate_limit_prune", { p_older_than: "7 days" });
  } catch {
    // non-fatal
  }

  return NextResponse.json({
    ok: true,
    expired: data?.length ?? 0,
    ran_at: new Date().toISOString(),
  });
}
