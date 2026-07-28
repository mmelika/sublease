// Placeholder types. Regenerate with the Supabase CLI once logged in:
//   supabase login
//   supabase gen types typescript --project-id <ref> \
//     > src/lib/supabase/database.types.ts
//
// Until then, we use permissive types so the SDK's generics don't fight us.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = any;

export type ListingStatus = "active" | "paused" | "filled" | "expired";
export type ParkingKind = "none" | "street" | "assigned" | "garage";
export type ReportTargetType = "listing" | "user" | "message";

export interface SchoolRow {
  id: string;
  name: string;
  email_domain: string;
  city: string | null;
  state: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRow {
  id: string;
  school_id: string;
  email: string;
  full_name: string | null;
  display_name: string | null;
  grad_year: number | null;
  major: string | null;
  bio: string | null;
  profile_photo_url: string | null;
  email_verified_at: string | null;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcademicTermRow {
  id: string;
  school_id: string;
  name: string;
  kind: string | null;
  start_date: string;
  end_date: string;
  created_at: string;
  updated_at: string;
}

export interface ListingRow {
  id: string;
  user_id: string;
  school_id: string;
  title: string;
  street_address: string;
  cross_street: string | null;
  neighborhood: string | null;
  lat: number | null;
  lng: number | null;
  rent_monthly: number;
  sublease_start: string;
  sublease_end: string;
  sublease_range: string;
  lease_end_date: string | null;
  covers_full_lease: boolean;
  bedrooms: number;
  bathrooms: number;
  furnished: boolean;
  pets_allowed: boolean;
  parking: ParkingKind | null;
  description: string | null;
  preferred_tenant_notes: string | null;
  status: ListingStatus;
  disclaimer_accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ListingPhotoRow {
  id: string;
  listing_id: string;
  url: string;
  storage_path: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ThreadRow {
  id: string;
  listing_id: string;
  subleasor_id: string;
  subleasee_id: string;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string;
  body_flagged: boolean;
  flag_reasons: unknown;
  created_at: string;
}

export interface ReportRow {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: string;
  notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}
