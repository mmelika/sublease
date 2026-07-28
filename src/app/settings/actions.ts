"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAvatarPath } from "@/lib/profile";

export type ProfileActionState = {
  error?: string;
  notice?: string;
};

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const profileSchema = z.object({
  fullName: z.string().trim().max(120, "Full name must be 120 characters or less."),
  displayName: z
    .string()
    .trim()
    .max(80, "Display name must be 80 characters or less."),
  gradYear: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{4}$/.test(value), {
      message: "Grad year must be a 4-digit year.",
    })
    .transform((value) => (value ? Number(value) : null))
    .refine((value) => value === null || (value >= 2024 && value <= 2100), {
      message: "Grad year must be between 2024 and 2100.",
    }),
  major: z.string().trim().max(120, "Major must be 120 characters or less."),
  bio: z.string().trim().max(600, "Bio must be 600 characters or less."),
});

function optionalText(value: string): string | null {
  const normalized = value.trim().replace(/\s+/g, " ");
  return normalized || null;
}

export async function updateProfileAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You need to log in again before updating your profile." };
  }

  const parsed = profileSchema.safeParse({
    fullName: String(formData.get("full_name") ?? ""),
    displayName: String(formData.get("display_name") ?? ""),
    gradYear: String(formData.get("grad_year") ?? ""),
    major: String(formData.get("major") ?? ""),
    bio: String(formData.get("bio") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Profile data is invalid." };
  }

  const avatar = formData.get("avatar");
  const removeAvatar = formData.get("remove_avatar") === "on";
  const avatarPath = getAvatarPath(user.id);
  let profilePhotoUrl: string | null | undefined;

  if (avatar instanceof File && avatar.size > 0) {
    if (!ALLOWED_AVATAR_TYPES.has(avatar.type)) {
      return { error: "Avatar must be a JPG, PNG, GIF, or WebP image." };
    }
    if (avatar.size > MAX_AVATAR_BYTES) {
      return { error: "Avatar must be 2 MB or smaller." };
    }

    const { error: uploadError } = await supabase.storage.from("avatars").upload(avatarPath, avatar, {
      cacheControl: "3600",
      contentType: avatar.type,
      upsert: true,
    });

    if (uploadError) {
      return { error: "Avatar upload failed. Check your storage setup and try again." };
    }

    const { data } = supabase.storage.from("avatars").getPublicUrl(avatarPath);
    profilePhotoUrl = data.publicUrl;
  } else if (removeAvatar) {
    const { error: removeError } = await supabase.storage.from("avatars").remove([avatarPath]);
    if (removeError && !removeError.message.toLowerCase().includes("not found")) {
      return { error: "Couldn’t remove your avatar right now. Try again." };
    }
    profilePhotoUrl = null;
  }

  const { error: updateError } = await supabase
    .from("users")
    .update({
      full_name: optionalText(parsed.data.fullName),
      display_name: optionalText(parsed.data.displayName),
      grad_year: parsed.data.gradYear,
      major: optionalText(parsed.data.major),
      bio: optionalText(parsed.data.bio),
      ...(profilePhotoUrl !== undefined ? { profile_photo_url: profilePhotoUrl } : {}),
    })
    .eq("id", user.id);

  if (updateError) {
    return { error: "Couldn’t save your profile right now. Try again." };
  }

  revalidatePath("/settings");
  revalidatePath(`/u/${user.id}`);

  return { notice: "Profile updated." };
}
