import { createSupabaseServerClient } from "@/lib/supabase/server";

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const DEFAULT_CITY = "San Luis Obispo";
const DEFAULT_STATE = "CA";
const DEFAULT_COUNTRY = "USA";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function normalizeCoordinate(value: string | undefined) {
  if (!value) return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function buildQuery(streetAddress: string, neighborhood: string | null) {
  return [streetAddress, neighborhood, DEFAULT_CITY, DEFAULT_STATE, DEFAULT_COUNTRY]
    .filter(Boolean)
    .join(", ");
}

export async function resolveListingCoordinates(options: {
  supabase: SupabaseServerClient;
  schoolId: string;
  streetAddress: string;
  neighborhood?: string | null;
}) {
  const streetAddress = options.streetAddress.trim();
  const neighborhood = options.neighborhood?.trim() || null;

  if (!streetAddress) {
    return { lat: null, lng: null };
  }

  let cachedQuery = options.supabase
    .from("listings")
    .select("lat, lng")
    .eq("school_id", options.schoolId)
    .eq("street_address", streetAddress)
    .not("lat", "is", null)
    .not("lng", "is", null)
    .order("created_at", { ascending: false })
    .limit(1);

  if (neighborhood) {
    cachedQuery = cachedQuery.eq("neighborhood", neighborhood);
  }

  const { data: cached } = await cachedQuery.maybeSingle();
  if (cached?.lat != null && cached.lng != null) {
    return {
      lat: Number(cached.lat),
      lng: Number(cached.lng),
    };
  }

  try {
    const response = await fetch(
      `${NOMINATIM_URL}?format=jsonv2&limit=1&q=${encodeURIComponent(
        buildQuery(streetAddress, neighborhood),
      )}`,
      {
        headers: {
          "Accept-Language": "en-US",
          "User-Agent": "Sublease/0.1 (Cal Poly SLO student subleases)",
        },
      },
    );

    if (!response.ok) {
      return { lat: null, lng: null };
    }

    const results = (await response.json()) as Array<{ lat?: string; lon?: string }>;
    const lat = normalizeCoordinate(results[0]?.lat);
    const lng = normalizeCoordinate(results[0]?.lon);

    if (lat == null || lng == null) {
      return { lat: null, lng: null };
    }

    return { lat, lng };
  } catch {
    return { lat: null, lng: null };
  }
}
