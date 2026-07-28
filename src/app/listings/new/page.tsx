import Link from "next/link";
import { redirect } from "next/navigation";
import { createListingAction } from "@/app/listings/actions";
import { ListingForm } from "@/components/listings/listing-form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "New listing" };

const EMPTY_DEFAULTS = {
  title: "",
  streetAddress: "",
  crossStreet: "",
  neighborhood: "",
  rentMonthly: "",
  subleaseStart: "",
  subleaseEnd: "",
  leaseEndDate: "",
  bedrooms: "1",
  bathrooms: "1",
  parking: "",
  description: "",
  preferredTenantNotes: "",
  furnished: false,
  petsAllowed: false,
  coversFullLease: false,
  disclaimerAccepted: false,
  termIds: [] as string[],
};

export default async function NewListingPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/listings/new");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("school_id, email_verified_at")
    .eq("id", user.id)
    .maybeSingle();

  const { data: academicTerms } = profile
    ? await supabase
        .from("academic_terms")
        .select("id, name, start_date, end_date")
        .eq("school_id", profile.school_id)
        .order("start_date", { ascending: true })
    : { data: [] };

  if (!profile) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Profile not ready</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>Your account exists, but your profile row is missing.</p>
            <Link href="/settings" className={buttonVariants({ variant: "outline" })}>
              Go to settings
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!profile.email_verified_at) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Verify your email first</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              Listings are limited to verified school accounts. Finish the email verification flow,
              then come back and post.
            </p>
            <Link href="/verify-email" className={buttonVariants({ variant: "outline" })}>
              Open verification page
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Listing wizard
          </div>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">Post a sublease</h1>
          <p className="mt-3 text-base text-muted-foreground">
            Start with the core facts: dates, rent, fit, photos, and the expectations someone
            should know before they message you.
          </p>
        </div>
        <Link href="/my-listings" className={buttonVariants({ variant: "outline" })}>
          Back to my listings
        </Link>
      </div>

      <ListingForm
        action={createListingAction}
        submitLabel="Publish listing"
        cancelHref="/my-listings"
        academicTerms={academicTerms ?? []}
        defaults={EMPTY_DEFAULTS}
      />
    </div>
  );
}
