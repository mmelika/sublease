import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageOwner } from "@/components/listings/message-owner";
import { ProfileAvatar } from "@/components/profile-avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatBedsBaths,
  formatCurrency,
  formatDateRange,
  formatParkingLabel,
  isUuid,
  noticeLabel,
} from "@/lib/listings";
import { getPublicProfileName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function amenityLabel(active: boolean, label: string) {
  return active ? label : `No ${label.toLowerCase()}`;
}

export default async function ListingDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const [{ id }, searchParams] = await Promise.all([props.params, props.searchParams]);
  if (!isUuid(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-1 items-center px-4 py-16">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Log in to view listing details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              Listings are kept inside the verified school network. Sign in with your school email
              to browse availability, dates, and owner details.
            </p>
            <div className="flex gap-3">
              <Link href={`/login?next=/listings/${id}`} className={buttonVariants({})}>
                Log in
              </Link>
              <Link href="/signup" className={buttonVariants({ variant: "outline" })}>
                Create account
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { data: listing } = await supabase.from("listings").select("*").eq("id", id).maybeSingle();
  if (!listing) notFound();

  const [ownerResult, photosResult, listingTermsResult] = await Promise.all([
    supabase
      .from("users")
      .select("id, email, display_name, full_name, grad_year, major, profile_photo_url, bio")
      .eq("id", listing.user_id)
      .maybeSingle(),
    supabase
      .from("listing_photos")
      .select("id, url")
      .eq("listing_id", id)
      .order("sort_order", { ascending: true }),
    supabase.from("listing_terms").select("term_id").eq("listing_id", id),
  ]);

  const termIds = (listingTermsResult.data ?? []).map((row) => row.term_id);
  const termsResult = termIds.length
    ? await supabase
        .from("academic_terms")
        .select("id, name")
        .in("id", termIds)
        .order("start_date", { ascending: true })
    : { data: [] as Array<{ id: string; name: string }> };

  const owner = ownerResult.data;
  const photos = photosResult.data ?? [];
  const heroPhoto = photos[0]?.url ?? null;
  const isOwner = user.id === listing.user_id;
  const banner = noticeLabel(searchParams.notice);
  const ownerName = owner ? getPublicProfileName(owner) : "Student";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      {banner && (
        <div className="mb-6 rounded-2xl border border-amber-300/60 bg-amber-50/90 px-4 py-3 text-sm text-amber-900">
          {banner}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="relative h-[360px] overflow-hidden border-b border-border/70 bg-[linear-gradient(120deg,oklch(0.88_0.05_198),oklch(0.97_0.02_90),oklch(0.84_0.08_160))]">
              {heroPhoto ? (
                <Image
                  src={heroPhoto}
                  alt={listing.title}
                  fill
                  sizes="(min-width: 1024px) 66vw, 100vw"
                  className="object-cover"
                  unoptimized
                />
              ) : (
                <div className="flex h-full flex-col justify-between p-8">
                  <Badge className="w-fit bg-background/80 text-foreground">No photos yet</Badge>
                  <div className="max-w-xl">
                    <div className="text-xs uppercase tracking-[0.28em] text-foreground/55">
                      Cal Poly student housing
                    </div>
                    <h1 className="mt-3 text-4xl font-semibold tracking-tight">{listing.title}</h1>
                    <p className="mt-3 text-base text-foreground/70">
                      {listing.neighborhood || listing.street_address}
                    </p>
                  </div>
                </div>
              )}
            </div>
            <CardContent className="space-y-5 pt-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
                    {listing.neighborhood || "San Luis Obispo"}
                  </div>
                  <h1 className="mt-2 text-3xl font-semibold tracking-tight">{listing.title}</h1>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {listing.street_address}
                    {listing.cross_street ? ` · near ${listing.cross_street}` : ""}
                  </p>
                </div>
                <div className="rounded-2xl border border-border/80 bg-background/80 px-4 py-3 text-right">
                  <div className="text-2xl font-semibold">{formatCurrency(listing.rent_monthly)}</div>
                  <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                    monthly rent
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="bg-background/80">
                  {formatBedsBaths(listing.bedrooms, listing.bathrooms)}
                </Badge>
                <Badge variant="outline" className="bg-background/80">
                  {formatDateRange(listing.sublease_start, listing.sublease_end)}
                </Badge>
                <Badge variant="outline" className="bg-background/80">
                  {formatParkingLabel(listing.parking)}
                </Badge>
                {termsResult.data?.map((term) => (
                  <Badge key={term.id} variant="secondary">
                    {term.name}
                  </Badge>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                    Availability
                  </div>
                  <div className="mt-2 text-lg font-medium">
                    {formatDateRange(listing.sublease_start, listing.sublease_end)}
                  </div>
                  <div className="mt-2 text-sm text-muted-foreground">
                    Lease end {listing.lease_end_date || "not specified"}
                  </div>
                </div>
                <div className="rounded-2xl border border-border/80 bg-background/70 p-4">
                  <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                    Setup
                  </div>
                  <div className="mt-2 text-lg font-medium">
                    {amenityLabel(!!listing.furnished, "Furnished")}
                  </div>
                  <div className="mt-2 text-sm text-muted-foreground">
                    {amenityLabel(!!listing.pets_allowed, "Pets allowed")}
                    {listing.covers_full_lease ? " · covers full lease" : ""}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-semibold">Description</h2>
                <p className="text-sm leading-7 text-muted-foreground">
                  {listing.description || "No additional description yet."}
                </p>
              </div>

              {listing.preferred_tenant_notes && (
                <div className="space-y-3">
                  <h2 className="text-lg font-semibold">Preferred tenant notes</h2>
                  <p className="text-sm leading-7 text-muted-foreground">
                    {listing.preferred_tenant_notes}
                  </p>
                </div>
              )}

              {!isOwner && (
                <div className="pt-1 text-xs text-muted-foreground">
                  Something off?{" "}
                  <Link
                    href={`/report?type=listing&id=${listing.id}`}
                    className="underline hover:text-foreground"
                  >
                    Report this listing
                  </Link>
                  .
                </div>
              )}

              {photos.length > 1 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {photos.slice(1).map((photo) => (
                    <Image
                      key={photo.id}
                      src={photo.url}
                      alt=""
                      width={800}
                      height={480}
                      className="h-48 w-full rounded-2xl border border-border/70 object-cover"
                      unoptimized
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Hosted by</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <ProfileAvatar
                  name={ownerName}
                  url={owner?.profile_photo_url}
                  size="md"
                />
                <div>
                  <div className="font-medium">{ownerName}</div>
                  <div className="text-sm text-muted-foreground">
                    {[owner?.major, owner?.grad_year ? `Class of ${owner.grad_year}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                {owner?.bio || "No public bio yet."}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href={`/u/${listing.user_id}`} className={buttonVariants({ variant: "outline" })}>
                  View profile
                </Link>
                {isOwner ? (
                  <Link href={`/listings/${id}/edit`} className={buttonVariants({})}>
                    Edit listing
                  </Link>
                ) : listing.status === "active" ? (
                  <MessageOwner listingId={listing.id} ownerName={ownerName} />
                ) : (
                  <span className="text-sm text-muted-foreground">
                    This listing isn&apos;t accepting messages right now.
                  </span>
                )}
              </div>
            </CardContent>
          </Card>

          {isOwner && (
            <Card>
              <CardHeader>
                <CardTitle>Owner tools</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  This listing is visible to you even when paused or filled. Use the owner dashboard
                  to change status or remove it entirely.
                </p>
                <Link href="/my-listings" className={buttonVariants({ variant: "outline" })}>
                  Manage my listings
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
