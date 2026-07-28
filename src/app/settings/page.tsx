import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProfileAvatar } from "@/components/profile-avatar";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClassYearLabel, getPublicProfileName } from "@/lib/profile";
import { ProfileForm } from "./profile-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/settings");
  }

  const { data: profile, error } = await supabase
    .from("users")
    .select(
      "id, email, full_name, display_name, grad_year, major, bio, profile_photo_url, email_verified_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Profile unavailable</CardTitle>
            <CardDescription>
              Your account exists, but the profile row was not available to edit.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const publicName = getPublicProfileName(profile);
  const classYear = getClassYearLabel(profile.grad_year);

  return (
    <div className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-8 xl:grid-cols-[300px_1fr]">
      <Card size="sm" className="h-fit">
        <CardHeader>
          <CardTitle>Public preview</CardTitle>
          <CardDescription>What other students see.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <ProfileAvatar name={publicName} url={profile.profile_photo_url} size="lg" />
            <div className="space-y-1">
              <div className="text-lg font-medium leading-tight">{publicName}</div>
              {classYear && <div className="text-sm text-muted-foreground">{classYear}</div>}
              {profile.major && <div className="text-sm text-muted-foreground">{profile.major}</div>}
            </div>
          </div>

          {profile.bio ? (
            <p className="text-sm text-muted-foreground">{profile.bio}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Add a short bio.</p>
          )}

          <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
            <div className="font-medium text-foreground">{profile.email}</div>
            <div className="text-muted-foreground">
              {profile.email_verified_at ? "Email verified" : "Email verification pending"}
            </div>
          </div>

          <Link href={`/u/${profile.id}`} className={buttonVariants({ variant: "outline" })}>
            Open public profile
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Edit profile</CardTitle>
          <CardDescription>Keep it clean and recognizable.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            defaults={{
              fullName: profile.full_name ?? "",
              displayName: profile.display_name ?? "",
              gradYear: profile.grad_year?.toString() ?? "",
              major: profile.major ?? "",
              bio: profile.bio ?? "",
              hasAvatar: !!profile.profile_photo_url,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
