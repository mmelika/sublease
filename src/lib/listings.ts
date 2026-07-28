import type { ListingStatus } from "@/lib/supabase/database.types";

export const PARKING_OPTIONS = [
  { value: "none", label: "No parking" },
  { value: "street", label: "Street parking" },
  { value: "assigned", label: "Assigned space" },
  { value: "garage", label: "Garage" },
] as const;

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  active: "Active",
  paused: "Paused",
  filled: "Filled",
  expired: "Expired",
};

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export function formatCurrency(value: number | null | undefined) {
  if (typeof value !== "number") return "Rent unavailable";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateRange(start: string, end: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  });

  return `${formatter.format(new Date(start))} - ${formatter.format(new Date(end))}`;
}

export function formatBedsBaths(bedrooms: number, bathrooms: number) {
  return `${bedrooms} bd · ${trimTrailingZero(bathrooms)} ba`;
}

export function formatParkingLabel(value: string | null | undefined) {
  if (!value) return "Parking flexible";
  return PARKING_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function trimTrailingZero(value: number) {
  return Number.isInteger(value) ? `${value}` : `${value}`;
}

export function toNullableText(value: string) {
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized || null;
}

export function toStorageSafeName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function noticeLabel(notice: string | null | undefined) {
  switch (notice) {
    case "photos_partial":
      return "Listing saved, but one or more photos could not be uploaded.";
    case "updated":
      return "Listing updated.";
    default:
      return null;
  }
}
