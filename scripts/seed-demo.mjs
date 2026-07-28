#!/usr/bin/env node
// Seeds demo listings against your remote Supabase project so you can demo
// browse/map/detail pages without signing up a second account manually.
//
// Usage (from project root):
//   node scripts/seed-demo.mjs
//
// Env required (from .env.local):
//   NEXT_PUBLIC_SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//
// Re-running is safe: users are upserted by email, listings by title+address.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadDotEnv() {
  try {
    const raw = readFileSync(join(__dirname, "..", ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match) continue;
      const [, key, value] = match;
      if (!(key in process.env)) process.env[key] = value.replace(/^"|"$/g, "");
    }
  } catch {
    // optional
  }
}
loadDotEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local",
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const DEMO_PASSWORD = "Demo-Sublease-2026!";

const DEMO_USERS = [
  {
    email: "demo.alex@calpoly.edu",
    display_name: "Alex R.",
    full_name: "Alex Romero",
    grad_year: 2027,
    major: "Mechanical Engineering",
    bio: "Spring quarter abroad — looking for someone to take my spot near campus.",
  },
  {
    email: "demo.sam@calpoly.edu",
    display_name: "Sam K.",
    full_name: "Samira Khan",
    grad_year: 2026,
    major: "Business Administration",
    bio: "Graduating early. House is close to downtown and Laguna Lake.",
  },
  {
    email: "demo.jordan@calpoly.edu",
    display_name: "Jordan T.",
    full_name: "Jordan Tate",
    grad_year: 2028,
    major: "Computer Science",
    bio: "Summer internship in Seattle. Apartment is quiet, furnished, walkable.",
  },
];

const DEMO_LISTINGS = [
  {
    owner_email: "demo.alex@calpoly.edu",
    title: "Sunny room near Poly Canyon Village",
    street_address: "1 Grand Ave",
    cross_street: "Slack St",
    neighborhood: "Cal Poly",
    lat: 35.30098,
    lng: -120.66288,
    rent_monthly: 1100,
    sublease_start: "2026-06-15",
    sublease_end: "2026-09-15",
    bedrooms: 1,
    bathrooms: 1,
    furnished: true,
    pets_allowed: false,
    parking: "assigned",
    covers_full_lease: false,
    description:
      "Private bedroom in a shared Poly Canyon Village suite. Walk to class in 10 minutes. Gym and trails nearby.",
    preferred_tenant_notes: "Quiet, clean, ideally another Cal Poly student.",
    photos: [
      "https://picsum.photos/seed/slo-1a/1200/800",
      "https://picsum.photos/seed/slo-1b/1200/800",
    ],
  },
  {
    owner_email: "demo.sam@calpoly.edu",
    title: "Downtown SLO 2BR — walk to Higuera",
    street_address: "1234 Marsh St",
    cross_street: "Broad St",
    neighborhood: "Downtown",
    lat: 35.2783,
    lng: -120.6614,
    rent_monthly: 1850,
    sublease_start: "2026-07-01",
    sublease_end: "2026-12-20",
    bedrooms: 2,
    bathrooms: 1,
    furnished: false,
    pets_allowed: true,
    parking: "street",
    covers_full_lease: true,
    description:
      "Full apartment available. Bike to campus in 15 minutes, walk to downtown in 5. Pet-friendly landlord.",
    preferred_tenant_notes: "Couple or two housemates who split rent works great.",
    photos: [
      "https://picsum.photos/seed/slo-2a/1200/800",
      "https://picsum.photos/seed/slo-2b/1200/800",
      "https://picsum.photos/seed/slo-2c/1200/800",
    ],
  },
  {
    owner_email: "demo.jordan@calpoly.edu",
    title: "Quiet studio by Laguna Lake",
    street_address: "200 Madonna Rd",
    cross_street: "Oceanaire Dr",
    neighborhood: "Laguna Lake",
    lat: 35.2609,
    lng: -120.688,
    rent_monthly: 1450,
    sublease_start: "2026-06-22",
    sublease_end: "2026-08-22",
    bedrooms: 0,
    bathrooms: 1,
    furnished: true,
    pets_allowed: false,
    parking: "garage",
    covers_full_lease: false,
    description:
      "Furnished studio, great natural light, quiet neighborhood. Short drive or bike to campus.",
    preferred_tenant_notes: "Summer internship folks welcome.",
    photos: [
      "https://picsum.photos/seed/slo-3a/1200/800",
      "https://picsum.photos/seed/slo-3b/1200/800",
    ],
  },
];

async function findOrCreateUser(email, profile) {
  const { data: listed, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });
  if (listErr) throw listErr;

  const existing = listed.users.find(
    (u) => (u.email ?? "").toLowerCase() === email.toLowerCase(),
  );

  let userId = existing?.id;
  if (!userId) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });
    if (createErr) throw createErr;
    userId = created.user?.id;
    console.log(`  + created auth user ${email}`);
  } else {
    console.log(`  · found existing auth user ${email}`);
  }

  // Ensure email is confirmed (handle_new_auth_user populates email_verified_at
  // from auth.users.email_confirmed_at).
  if (existing && !existing.email_confirmed_at) {
    await admin.auth.admin.updateUserById(existing.id, { email_confirm: true });
  }

  // Patch public profile fields (the trigger created the row already).
  const { error: profileErr } = await admin
    .from("users")
    .update({
      display_name: profile.display_name,
      full_name: profile.full_name,
      grad_year: profile.grad_year,
      major: profile.major,
      bio: profile.bio,
    })
    .eq("id", userId);
  if (profileErr) throw profileErr;

  return userId;
}

async function seedListing(userId, listing) {
  const { data: school, error: schoolErr } = await admin
    .from("schools")
    .select("id")
    .eq("email_domain", "calpoly.edu")
    .maybeSingle();
  if (schoolErr) throw schoolErr;
  if (!school) {
    throw new Error(
      "schools table has no calpoly.edu row — apply migrations 0001–0013 first.",
    );
  }

  const { data: existing } = await admin
    .from("listings")
    .select("id")
    .eq("user_id", userId)
    .eq("title", listing.title)
    .eq("street_address", listing.street_address)
    .maybeSingle();

  let listingId = existing?.id;
  if (listingId) {
    console.log(`  · listing exists: ${listing.title}`);
    return listingId;
  }

  const { data: inserted, error: insertErr } = await admin
    .from("listings")
    .insert({
      user_id: userId,
      school_id: school.id,
      title: listing.title,
      street_address: listing.street_address,
      cross_street: listing.cross_street,
      neighborhood: listing.neighborhood,
      lat: listing.lat,
      lng: listing.lng,
      rent_monthly: listing.rent_monthly,
      sublease_start: listing.sublease_start,
      sublease_end: listing.sublease_end,
      bedrooms: listing.bedrooms,
      bathrooms: listing.bathrooms,
      furnished: listing.furnished,
      pets_allowed: listing.pets_allowed,
      parking: listing.parking,
      covers_full_lease: listing.covers_full_lease,
      description: listing.description,
      preferred_tenant_notes: listing.preferred_tenant_notes,
      disclaimer_accepted_at: new Date().toISOString(),
      status: "active",
    })
    .select("id")
    .single();
  if (insertErr) throw insertErr;
  listingId = inserted.id;
  console.log(`  + listing created: ${listing.title}`);

  const photoRows = listing.photos.map((url, idx) => ({
    listing_id: listingId,
    url,
    sort_order: idx,
  }));
  if (photoRows.length) {
    const { error: photoErr } = await admin.from("listing_photos").insert(photoRows);
    if (photoErr) throw photoErr;
  }
  return listingId;
}

async function main() {
  console.log(`Seeding demo data to ${url}`);

  const userIds = {};
  console.log("\nUsers:");
  for (const u of DEMO_USERS) {
    userIds[u.email] = await findOrCreateUser(u.email, u);
  }

  console.log("\nListings:");
  for (const listing of DEMO_LISTINGS) {
    const ownerId = userIds[listing.owner_email];
    if (!ownerId) throw new Error(`No user for ${listing.owner_email}`);
    await seedListing(ownerId, listing);
  }

  console.log("\nDone. Demo password for all accounts:", DEMO_PASSWORD);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
