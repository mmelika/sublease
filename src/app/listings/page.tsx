import Link from "next/link";
import { ListingCard } from "@/components/listings/listing-card";
import { ListingsMap, type MapListing } from "@/components/listings/listings-map";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getPublicProfileName } from "@/lib/profile";
import type {
  AcademicTermRow,
  ListingPhotoRow,
  ListingRow,
  UserRow,
} from "@/lib/supabase/database.types";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Browse listings" };

const PAGE_SIZE = 12;
const BEDROOM_OPTIONS = ["1", "2", "3", "4"] as const;
const FILTER_SELECT_CLASS =
  "h-9 w-full rounded-xl border border-input/85 bg-background/80 px-3 text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.4)] outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40";

type RawSearchParams = Record<string, string | string[] | undefined>;
type BrowseView = "list" | "map";

type BrowseFilters = {
  minRent: string;
  maxRent: string;
  bedrooms: string;
  furnished: boolean;
  start: string;
  end: string;
  termId: string;
  view: BrowseView;
  page: number;
};

type ListingSummaryRow = Pick<
  ListingRow,
  | "id"
  | "user_id"
  | "title"
  | "street_address"
  | "neighborhood"
  | "rent_monthly"
  | "sublease_start"
  | "sublease_end"
  | "bedrooms"
  | "bathrooms"
  | "furnished"
  | "status"
  | "created_at"
>;

type ListingMapRow = Pick<
  ListingRow,
  "id" | "title" | "street_address" | "neighborhood" | "rent_monthly" | "lat" | "lng"
>;

type ListingPhotoSummaryRow = Pick<ListingPhotoRow, "listing_id" | "url" | "sort_order">;
type ListingOwnerSummaryRow = Pick<
  UserRow,
  "id" | "email" | "display_name" | "full_name" | "grad_year" | "major"
>;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function normalizeMoneyParam(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? String(parsed) : "";
}

function normalizeDateParam(value: string) {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return "";
  const date = new Date(`${trimmed}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : trimmed;
}

function normalizePageParam(value: string) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 1 ? parsed : 1;
}

function normalizeViewParam(value: string): BrowseView {
  return value === "map" ? "map" : "list";
}

function normalizeBrowseFilters(rawSearchParams: RawSearchParams): BrowseFilters {
  let minRent = normalizeMoneyParam(firstValue(rawSearchParams.min_rent));
  let maxRent = normalizeMoneyParam(firstValue(rawSearchParams.max_rent));

  if (minRent && maxRent && Number(minRent) > Number(maxRent)) {
    [minRent, maxRent] = [maxRent, minRent];
  }

  let start = normalizeDateParam(firstValue(rawSearchParams.start));
  let end = normalizeDateParam(firstValue(rawSearchParams.end));

  if (start && end && start > end) {
    [start, end] = [end, start];
  }

  const bedrooms = BEDROOM_OPTIONS.includes(
    firstValue(rawSearchParams.bedrooms) as (typeof BEDROOM_OPTIONS)[number],
  )
    ? firstValue(rawSearchParams.bedrooms)
    : "";

  const furnishedValue = firstValue(rawSearchParams.furnished).toLowerCase();

  return {
    minRent,
    maxRent,
    bedrooms,
    furnished:
      furnishedValue === "1" ||
      furnishedValue === "true" ||
      furnishedValue === "on" ||
      furnishedValue === "yes",
    start,
    end,
    termId: firstValue(rawSearchParams.term_id),
    view: normalizeViewParam(firstValue(rawSearchParams.view)),
    page: normalizePageParam(firstValue(rawSearchParams.page)),
  };
}

function buildBrowseHref(filters: BrowseFilters, page: number) {
  const params = new URLSearchParams();

  if (filters.minRent) params.set("min_rent", filters.minRent);
  if (filters.maxRent) params.set("max_rent", filters.maxRent);
  if (filters.bedrooms) params.set("bedrooms", filters.bedrooms);
  if (filters.furnished) params.set("furnished", "1");
  if (filters.start) params.set("start", filters.start);
  if (filters.end) params.set("end", filters.end);
  if (filters.termId) params.set("term_id", filters.termId);
  if (filters.view === "map") params.set("view", "map");
  if (page > 1) params.set("page", String(page));

  const query = params.toString();
  return query ? `/listings?${query}` : "/listings";
}

function clearBrowseFilters(filters: BrowseFilters): BrowseFilters {
  return {
    ...filters,
    minRent: "",
    maxRent: "",
    bedrooms: "",
    furnished: false,
    start: "",
    end: "",
    termId: "",
    page: 1,
  };
}

function applyListingFilters(
  // The Supabase query builders are not typed cleanly in this repo yet.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  query: any,
  filters: {
    minRent: string;
    maxRent: string;
    bedrooms: string;
    furnished: boolean;
    effectiveStart: string;
    effectiveEnd: string;
  },
) {
  if (filters.minRent) {
    query = query.gte("rent_monthly", Number(filters.minRent));
  }

  if (filters.maxRent) {
    query = query.lte("rent_monthly", Number(filters.maxRent));
  }

  if (filters.bedrooms) {
    query = query.gte("bedrooms", Number(filters.bedrooms));
  }

  if (filters.furnished) {
    query = query.eq("furnished", true);
  }

  if (filters.effectiveStart && filters.effectiveEnd) {
    query = query.overlaps(
      "sublease_range",
      `[${filters.effectiveStart},${filters.effectiveEnd}]`,
    );
  } else if (filters.effectiveStart) {
    query = query.gte("sublease_end", filters.effectiveStart);
  } else if (filters.effectiveEnd) {
    query = query.lte("sublease_start", filters.effectiveEnd);
  }

  return query;
}

export default async function ListingsPage(props: {
  searchParams: Promise<RawSearchParams>;
}) {
  const [supabase, rawSearchParams] = await Promise.all([
    createSupabaseServerClient(),
    props.searchParams,
  ]);
  const searchFilters = normalizeBrowseFilters(rawSearchParams);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10">
        <Card className="w-full overflow-hidden">
          <div className="grid gap-0 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="border-b border-border/70 bg-[radial-gradient(circle_at_top_left,oklch(0.9_0.08_200),transparent_35%),linear-gradient(160deg,oklch(0.97_0.02_95),oklch(0.93_0.03_80))] p-7 lg:border-r lg:border-b-0">
              <div className="text-xs uppercase tracking-[0.24em] text-foreground/56">
                Verified network
              </div>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
                Browse verified student subleases
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-foreground/70">
                Sign in with your school email to view listings and profiles.
              </p>
            </div>
            <CardContent className="flex flex-col justify-center gap-3 p-7">
              <Link href="/login?next=/listings" className={buttonVariants({})}>
                Log in to browse
              </Link>
              <Link href="/signup" className={buttonVariants({ variant: "outline" })}>
                Create account
              </Link>
              <p className="text-sm text-muted-foreground">
                Only verified school accounts can view and post listings.
              </p>
            </CardContent>
          </div>
        </Card>
      </div>
    );
  }

  const { data: profile } = await supabase
    .from("users")
    .select("school_id, email_verified_at")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Profile not ready</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>Your account exists, but the profile row still needs to finish setup.</p>
            <Link href="/settings" className={buttonVariants({ variant: "outline" })}>
              Open settings
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!profile.email_verified_at) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Verify your email to browse</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>Active listings stay inside the verified school network.</p>
            <Link href="/verify-email" className={buttonVariants({ variant: "outline" })}>
              Open verification page
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { data: academicTerms } = await supabase
    .from("academic_terms")
    .select("id, name, start_date, end_date")
    .eq("school_id", profile.school_id)
    .order("start_date", { ascending: true });

  const termOptions = (academicTerms ?? []) as AcademicTermRow[];
  const selectedTerm = termOptions.find((term) => term.id === searchFilters.termId) ?? null;

  const filters: BrowseFilters = {
    ...searchFilters,
    termId: selectedTerm?.id ?? "",
  };

  const effectiveStart = filters.start || (!filters.end ? selectedTerm?.start_date ?? "" : "");
  const effectiveEnd = filters.end || (!filters.start ? selectedTerm?.end_date ?? "" : "");

  const countQuery = applyListingFilters(
    supabase.from("listings").select("id", { count: "exact", head: true }).eq("status", "active"),
    {
      minRent: filters.minRent,
      maxRent: filters.maxRent,
      bedrooms: filters.bedrooms,
      furnished: filters.furnished,
      effectiveStart,
      effectiveEnd,
    },
  );

  const { count, error: countError } = await countQuery;

  if (countError) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Couldn’t load listings</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Refresh the page and try again.
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(filters.page, totalPages);
  const rangeStart = (currentPage - 1) * PAGE_SIZE;
  const rangeEnd = rangeStart + PAGE_SIZE - 1;

  const listingsQuery = applyListingFilters(
    supabase
      .from("listings")
      .select(
        "id, user_id, title, street_address, neighborhood, rent_monthly, sublease_start, sublease_end, bedrooms, bathrooms, furnished, status, created_at",
      )
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .range(rangeStart, rangeEnd),
    {
      minRent: filters.minRent,
      maxRent: filters.maxRent,
      bedrooms: filters.bedrooms,
      furnished: filters.furnished,
      effectiveStart,
      effectiveEnd,
    },
  );

  const { data: listings, error } = await listingsQuery;

  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <Card>
          <CardHeader>
            <CardTitle>Couldn’t load listings</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Refresh the page and try again.
          </CardContent>
        </Card>
      </div>
    );
  }

  const rows: ListingSummaryRow[] = (listings ?? []) as ListingSummaryRow[];
  const listingIds = rows.map((listing) => listing.id);
  const ownerIds = Array.from(new Set(rows.map((listing) => listing.user_id)));

  const [photosResult, ownersResult, mapResult] = await Promise.all([
    listingIds.length
      ? supabase
          .from("listing_photos")
          .select("listing_id, url, sort_order")
          .in("listing_id", listingIds)
          .order("sort_order", { ascending: true })
      : Promise.resolve({ data: [] as ListingPhotoSummaryRow[] }),
    ownerIds.length
      ? supabase
          .from("users")
          .select("id, email, display_name, full_name, grad_year, major")
          .in("id", ownerIds)
      : Promise.resolve({ data: [] as ListingOwnerSummaryRow[] }),
    filters.view === "map" && totalCount
      ? applyListingFilters(
          supabase
            .from("listings")
            .select("id, title, street_address, neighborhood, rent_monthly, lat, lng")
            .eq("status", "active")
            .order("created_at", { ascending: false }),
          {
            minRent: filters.minRent,
            maxRent: filters.maxRent,
            bedrooms: filters.bedrooms,
            furnished: filters.furnished,
            effectiveStart,
            effectiveEnd,
          },
        )
      : Promise.resolve({ data: [] as ListingMapRow[] }),
  ]);

  const firstPhotoByListing = new Map<string, string>();
  for (const photo of photosResult.data ?? []) {
    if (!firstPhotoByListing.has(photo.listing_id)) {
      firstPhotoByListing.set(photo.listing_id, photo.url);
    }
  }

  const ownerById = new Map(
    (ownersResult.data ?? []).map((owner) => [
      owner.id,
      {
        name: getPublicProfileName(owner),
        gradYear: owner.grad_year,
        major: owner.major,
      },
    ]),
  );

  const mapListings: MapListing[] = ((mapResult.data ?? []) as ListingMapRow[])
    .filter((listing) => listing.lat != null && listing.lng != null)
    .map((listing) => ({
      id: listing.id,
      title: listing.title,
      neighborhood: listing.neighborhood,
      streetAddress: listing.street_address,
      rentMonthly: listing.rent_monthly,
      lat: Number(listing.lat),
      lng: Number(listing.lng),
    }));

  const summaryStart = totalCount ? rangeStart + 1 : 0;
  const summaryEnd = totalCount ? Math.min(rangeEnd + 1, totalCount) : 0;
  const usingTermDates = !!selectedTerm && !filters.start && !filters.end;
  const hasFilters =
    !!filters.minRent ||
    !!filters.maxRent ||
    !!filters.bedrooms ||
    filters.furnished ||
    !!filters.start ||
    !!filters.end ||
    usingTermDates;

  const previousHref = buildBrowseHref(filters, currentPage - 1);
  const nextHref = buildBrowseHref(filters, currentPage + 1);
  const resetHref = buildBrowseHref(clearBrowseFilters(filters), 1);
  const listViewHref = buildBrowseHref({ ...filters, view: "list" }, 1);
  const mapViewHref = buildBrowseHref({ ...filters, view: "map" }, 1);

  return (
    <div className="mx-auto w-full max-w-[92rem] px-4 py-6">
      <div className="space-y-5">
        <section className="rounded-[1.8rem] border border-white/55 bg-[radial-gradient(circle_at_top_left,oklch(0.92_0.08_200_/_0.86),transparent_30%),linear-gradient(145deg,oklch(0.985_0.008_96),oklch(0.952_0.022_88))] p-5 shadow-[0_34px_90px_-56px_rgba(0,0,0,0.32)]">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <div className="text-xs uppercase tracking-[0.24em] text-foreground/56">
                Browse
              </div>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight md:text-4xl">
                Find a Cal Poly sublease.
              </h1>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>
                  {totalCount
                    ? `Showing ${summaryStart}-${summaryEnd} of ${totalCount}`
                    : "No current matches"}
                </span>
                {totalPages > 1 && <span>Page {currentPage} of {totalPages}</span>}
                {usingTermDates && selectedTerm && <span>{selectedTerm.name} dates applied</span>}
                {filters.view === "map" && <span>{mapListings.length} map pins</span>}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl border border-input/80 bg-background/80 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]">
                <Link
                  href={listViewHref}
                  className={buttonVariants({
                    variant: filters.view === "list" ? "secondary" : "ghost",
                    size: "sm",
                  })}
                >
                  List
                </Link>
                <Link
                  href={mapViewHref}
                  className={buttonVariants({
                    variant: filters.view === "map" ? "secondary" : "ghost",
                    size: "sm",
                  })}
                >
                  Map
                </Link>
              </div>
              <Link href="/listings/new" className={buttonVariants({})}>
                Post your place
              </Link>
              <Link href="/my-listings" className={buttonVariants({ variant: "outline" })}>
                Manage listings
              </Link>
            </div>
          </div>
        </section>

        <Card size="sm">
          <CardContent className="pt-0">
            <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-[0.9fr_0.9fr_0.75fr_1fr_1fr_1.2fr_auto]">
              <input type="hidden" name="view" value={filters.view} />
              <div className="space-y-1">
                <label
                  htmlFor="min_rent"
                  className="text-[0.72rem] font-medium uppercase tracking-[0.2em] text-muted-foreground"
                >
                  Min rent
                </label>
                <Input
                  id="min_rent"
                  name="min_rent"
                  type="number"
                  min={0}
                  step={50}
                  defaultValue={filters.minRent}
                  placeholder="$700"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="max_rent"
                  className="text-[0.72rem] font-medium uppercase tracking-[0.2em] text-muted-foreground"
                >
                  Max rent
                </label>
                <Input
                  id="max_rent"
                  name="max_rent"
                  type="number"
                  min={0}
                  step={50}
                  defaultValue={filters.maxRent}
                  placeholder="$1600"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="bedrooms"
                  className="text-[0.72rem] font-medium uppercase tracking-[0.2em] text-muted-foreground"
                >
                  Bedrooms
                </label>
                <select
                  id="bedrooms"
                  name="bedrooms"
                  defaultValue={filters.bedrooms}
                  className={FILTER_SELECT_CLASS}
                >
                  <option value="">Any</option>
                  {BEDROOM_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}+ bed
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="start"
                  className="text-[0.72rem] font-medium uppercase tracking-[0.2em] text-muted-foreground"
                >
                  Start
                </label>
                <Input id="start" name="start" type="date" defaultValue={filters.start} />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="end"
                  className="text-[0.72rem] font-medium uppercase tracking-[0.2em] text-muted-foreground"
                >
                  End
                </label>
                <Input id="end" name="end" type="date" defaultValue={filters.end} />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="term_id"
                  className="text-[0.72rem] font-medium uppercase tracking-[0.2em] text-muted-foreground"
                >
                  Term shortcut
                </label>
                <select
                  id="term_id"
                  name="term_id"
                  defaultValue={filters.termId}
                  className={FILTER_SELECT_CLASS}
                >
                  <option value="">Any term</option>
                  {termOptions.map((term) => (
                    <option key={term.id} value={term.id}>
                      {term.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col justify-end gap-2">
                <label className="flex h-9 items-center gap-2 rounded-xl border border-input/85 bg-background/80 px-3 text-sm text-foreground">
                  <input
                    type="checkbox"
                    name="furnished"
                    value="1"
                    defaultChecked={filters.furnished}
                    className="size-4 accent-[var(--color-primary)]"
                  />
                  Furnished only
                </label>
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1">
                    Apply
                  </Button>
                  <Link
                    href={resetHref}
                    className={buttonVariants({ variant: "outline", className: "flex-1" })}
                  >
                    Reset
                  </Link>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        {filters.view === "map" &&
          (mapListings.length ? (
            <ListingsMap listings={mapListings} />
          ) : (
            <Card size="sm">
              <CardContent className="flex flex-wrap items-center gap-3 pt-0 text-sm text-muted-foreground">
                <span>The current matches do not have map pins yet.</span>
                <Link href={listViewHref} className={buttonVariants({ variant: "outline" })}>
                  Use list view
                </Link>
              </CardContent>
            </Card>
          ))}

        {rows.length ? (
          <>
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {rows.map((listing) => (
                <ListingCard
                  key={listing.id}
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
                  owner={ownerById.get(listing.user_id)}
                  status={listing.status}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.4rem] border border-white/45 bg-card/90 px-4 py-3 shadow-[0_24px_70px_-56px_rgba(15,23,42,0.4)]">
                <div className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </div>
                <div className="flex gap-2">
                  {currentPage > 1 ? (
                    <Link href={previousHref} className={buttonVariants({ variant: "outline" })}>
                      Previous
                    </Link>
                  ) : (
                    <span
                      className={buttonVariants({
                        variant: "outline",
                        className: "pointer-events-none opacity-50",
                      })}
                    >
                      Previous
                    </span>
                  )}
                  {currentPage < totalPages ? (
                    <Link href={nextHref} className={buttonVariants({})}>
                      Next
                    </Link>
                  ) : (
                    <span
                      className={buttonVariants({
                        className: "pointer-events-none opacity-50",
                      })}
                    >
                      Next
                    </span>
                  )}
                </div>
              </div>
            )}
          </>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                {hasFilters ? "No listings match these filters" : "No active listings yet"}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>
                {hasFilters
                  ? "Try widening the rent or date range."
                  : "The first browseable listings will show up here as soon as students publish them."}
              </span>
              <Link href={hasFilters ? resetHref : "/listings/new"} className={buttonVariants({})}>
                {hasFilters ? "Clear filters" : "Create the first one"}
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
