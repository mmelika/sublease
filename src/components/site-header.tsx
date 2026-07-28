import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { logoutAction } from "@/app/(auth)/actions";
import { UserMenu } from "@/components/user-menu";
import { getPublicProfileName } from "@/lib/profile";

export async function SiteHeader() {
  let userEmail: string | null = null;
  let userId: string | null = null;
  let userLabel: string | null = null;
  let isAdmin = false;
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      userId = data.user.id;
      userEmail = data.user.email ?? null;
      const { data: profile } = await supabase
        .from("users")
        .select("id, email, is_admin, display_name, full_name")
        .eq("id", data.user.id)
        .maybeSingle();
      isAdmin = !!profile?.is_admin;
      if (profile) {
        userLabel = getPublicProfileName(profile);
      }
    }
  } catch {
    // Env not wired yet — render the signed-out header.
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/35 bg-background/72 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[92rem] items-center justify-between px-4">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold tracking-tight">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_24px_var(--color-primary)]" />
          <span>
            Sublease<span className="text-muted-foreground">.slo</span>
          </span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/listings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Browse
          </Link>
          {userEmail ? (
            <>
              <Link
                href="/my-listings"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                My listings
              </Link>
              <Link
                href="/messages"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Messages
              </Link>
              <UserMenu
                email={userEmail}
                profileHref={userId ? `/u/${userId}` : "/settings"}
                triggerLabel={userLabel ?? userEmail.split("@")[0]}
                isAdmin={isAdmin}
                logoutAction={logoutAction}
              />
            </>
          ) : (
            <>
              <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Log in
              </Link>
              <Link href="/signup" className={buttonVariants({ size: "sm" })}>
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
