import type { UserRow } from "@/lib/supabase/database.types";

type ProfileIdentity = Pick<UserRow, "display_name" | "full_name" | "email">;

function normalizeText(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized || null;
}

export function getPublicProfileName(profile: ProfileIdentity): string {
  const displayName = normalizeText(profile.display_name);
  if (displayName) return displayName;

  const fullName = normalizeText(profile.full_name);
  if (fullName) {
    const parts = fullName.split(" ");
    if (parts.length === 1) return parts[0];
    const first = parts[0];
    const last = parts.at(-1);
    return last ? `${first} ${last[0]}.` : first;
  }

  const emailLocalPart = normalizeText(profile.email?.split("@")[0]);
  if (emailLocalPart) {
    return emailLocalPart
      .split(/[._-]+/)
      .filter(Boolean)
      .map((segment) => segment[0]?.toUpperCase() + segment.slice(1))
      .join(" ");
  }

  return "Student";
}

export function getProfileInitials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .filter(Boolean)
    .slice(0, 2)
    .join("");

  return letters || "S";
}

export function getClassYearLabel(gradYear: number | null): string | null {
  return gradYear ? `Class of ${gradYear}` : null;
}

export function getAvatarPath(userId: string): string {
  return `${userId}/avatar`;
}
