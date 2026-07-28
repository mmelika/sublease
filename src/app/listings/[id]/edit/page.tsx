import { notFound, redirect } from "next/navigation";
import { updateListingAction } from "@/app/listings/actions";
import { ListingForm } from "@/components/listings/listing-form";
import { isUuid } from "@/lib/listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Edit listing" };

export default async function EditListingPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  if (!isUuid(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/listings/${id}/edit`);
  }

  const { data: listing } = await supabase
    .from("listings")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!listing) {
    notFound();
  }

  if (listing.user_id !== user.id) {
    redirect("/my-listings");
  }

  const [photosResult, listingTermsResult, academicTermsResult] = await Promise.all([
    supabase
      .from("listing_photos")
      .select("id, url")
      .eq("listing_id", id)
      .order("sort_order", { ascending: true }),
    supabase.from("listing_terms").select("term_id").eq("listing_id", id),
    supabase
      .from("academic_terms")
      .select("id, name, start_date, end_date")
      .eq("school_id", listing.school_id)
      .order("start_date", { ascending: true }),
  ]);

  const boundAction = updateListingAction.bind(null, id);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10">
      <div className="mb-8 max-w-2xl">
        <div className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
          Edit listing
        </div>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">{listing.title}</h1>
        <p className="mt-3 text-base text-muted-foreground">
          Update the pricing, dates, or photos without rebuilding the listing from scratch.
        </p>
      </div>

      <ListingForm
        action={boundAction}
        submitLabel="Save changes"
        cancelHref={`/listings/${id}`}
        academicTerms={academicTermsResult.data ?? []}
        existingPhotos={photosResult.data ?? []}
        defaults={{
          title: listing.title ?? "",
          streetAddress: listing.street_address ?? "",
          crossStreet: listing.cross_street ?? "",
          neighborhood: listing.neighborhood ?? "",
          rentMonthly: String(listing.rent_monthly ?? ""),
          subleaseStart: listing.sublease_start ?? "",
          subleaseEnd: listing.sublease_end ?? "",
          leaseEndDate: listing.lease_end_date ?? "",
          bedrooms: String(listing.bedrooms ?? ""),
          bathrooms: String(listing.bathrooms ?? ""),
          parking: listing.parking ?? "",
          description: listing.description ?? "",
          preferredTenantNotes: listing.preferred_tenant_notes ?? "",
          furnished: !!listing.furnished,
          petsAllowed: !!listing.pets_allowed,
          coversFullLease: !!listing.covers_full_lease,
          disclaimerAccepted: true,
          termIds: (listingTermsResult.data ?? []).map((row) => row.term_id),
        }}
      />
    </div>
  );
}
