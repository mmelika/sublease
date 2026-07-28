import Link from "next/link";
import { redirect } from "next/navigation";
import { deleteListingAction, updateListingStatusAction } from "@/app/listings/actions";
import { ListingCard } from "@/components/listings/listing-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LISTING_STATUS_LABELS } from "@/lib/listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function summaryCount(listings: Array<{ status: string }>, status: string) {
  return listings.filter((listing) => listing.status === status).length;
}

export const metadata = { title: "My listings" };

export default async function MyListingsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/my-listings");
  }

  const { data: listings, error } = await supabase
    .from("listings")
    .select("id, title, street_address, neighborhood, rent_monthly, sublease_start, sublease_end, bedrooms, bathrooms, furnished, status, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Couldn’t load your listings</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Refresh the page and try again.
          </CardContent>
        </Card>
      </div>
    );
  }

  const listingRows = listings ?? [];
  const listingIds = listingRows.map((listing) => listing.id);
  const { data: photos } = listingIds.length
    ? await supabase
        .from("listing_photos")
        .select("listing_id, url, sort_order")
        .in("listing_id", listingIds)
        .order("sort_order", { ascending: true })
    : { data: [] as Array<{ listing_id: string; url: string; sort_order: number }> };

  const firstPhotoByListing = new Map<string, string>();
  for (const photo of photos ?? []) {
    if (!firstPhotoByListing.has(photo.listing_id)) {
      firstPhotoByListing.set(photo.listing_id, photo.url);
    }
  }

  if (!listingRows.length) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-12">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>No listings yet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>Your dashboard is empty. Publish your first sublease.</p>
            <Link href="/listings/new" className={buttonVariants({})}>
              Create a listing
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
            Owner dashboard
          </div>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">My listings</h1>
          <p className="mt-2 text-sm text-muted-foreground">Pause, fill, edit, or delete.</p>
        </div>
        <Link href="/listings/new" className={buttonVariants({})}>
          New listing
        </Link>
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-3 xl:max-w-4xl">
        {["active", "paused", "filled"].map((status) => (
          <Card key={status}>
            <CardContent className="pt-4">
              <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                {LISTING_STATUS_LABELS[status as keyof typeof LISTING_STATUS_LABELS]}
              </div>
              <div className="mt-2 text-3xl font-semibold">{summaryCount(listingRows, status)}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-5">
        {listingRows.map((listing) => (
          <div key={listing.id} className="grid gap-4 xl:grid-cols-[1fr_220px]">
            <ListingCard
              href={`/listings/${listing.id}`}
              title={listing.title}
              neighborhood={listing.neighborhood}
              streetAddress={listing.street_address}
              rentMonthly={listing.rent_monthly}
              bedrooms={listing.bedrooms}
              bathrooms={listing.bathrooms}
              subleaseStart={listing.sublease_start}
              subleaseEnd={listing.sublease_end}
              furnished={listing.furnished}
              photoUrl={firstPhotoByListing.get(listing.id)}
              owner={{ name: "You" }}
              status={listing.status}
            />
            <Card>
              <CardHeader className="pb-1">
                <CardTitle>Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Link href={`/listings/${listing.id}/edit`} className={buttonVariants({ variant: "outline" })}>
                  Edit details
                </Link>
                {listing.status !== "active" && (
                  <form action={updateListingStatusAction}>
                    <input type="hidden" name="listing_id" value={listing.id} />
                    <input type="hidden" name="status" value="active" />
                    <Button type="submit" className="w-full">
                      Set active
                    </Button>
                  </form>
                )}
                {listing.status !== "paused" && (
                  <form action={updateListingStatusAction}>
                    <input type="hidden" name="listing_id" value={listing.id} />
                    <input type="hidden" name="status" value="paused" />
                    <Button type="submit" variant="outline" className="w-full">
                      Pause listing
                    </Button>
                  </form>
                )}
                {listing.status !== "filled" && (
                  <form action={updateListingStatusAction}>
                    <input type="hidden" name="listing_id" value={listing.id} />
                    <input type="hidden" name="status" value="filled" />
                    <Button type="submit" variant="outline" className="w-full">
                      Mark filled
                    </Button>
                  </form>
                )}
                <form action={deleteListingAction}>
                  <input type="hidden" name="listing_id" value={listing.id} />
                  <Button type="submit" variant="destructive" className="w-full">
                    Delete listing
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
