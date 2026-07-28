import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProfileAvatar } from "@/components/profile-avatar";
import { getClassYearLabel, getPublicProfileName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function generateMetadata(props: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await props.params;
  return { title: `Profile ${userId.slice(0, 8)}` };
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export default async function PublicProfilePage(props: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await props.params;
  if (!isUuid(userId)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/u/${userId}`);
  }

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, email, full_name, display_name, grad_year, major, bio, profile_photo_url")
    .eq("id", userId)
    .maybeSingle();

  if (error || !profile) {
    notFound();
  }

  const publicName = getPublicProfileName(profile);
  const classYear = getClassYearLabel(profile.grad_year);
  const isSelf = user.id === profile.id;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <ProfileAvatar name={publicName} url={profile.profile_photo_url} size="lg" />
            <div className="space-y-1">
              <CardTitle className="text-2xl">{publicName}</CardTitle>
              {classYear && <p className="text-sm text-muted-foreground">{classYear}</p>}
              {profile.major && <p className="text-sm text-muted-foreground">{profile.major}</p>}
            </div>
          </div>
          {isSelf && (
            <Link href="/settings" className={buttonVariants({ variant: "outline" })}>
              Edit profile
            </Link>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {profile.bio ? (
            <p className="text-sm leading-6 text-muted-foreground">{profile.bio}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              No bio yet. Once listings and messaging land, this profile will help establish trust.
            </p>
          )}

          {isSelf && (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              This is your public-facing profile inside the marketplace. Your full name and school
              email stay private outside of protected workflows.
            </div>
          )}

          {!isSelf && (
            <div className="pt-1 text-xs text-muted-foreground">
              Something off?{" "}
              <Link
                href={`/report?type=user&id=${profile.id}`}
                className="underline hover:text-foreground"
              >
                Report this user
              </Link>
              .
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
