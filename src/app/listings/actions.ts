"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { resolveListingCoordinates } from "@/lib/geocoding";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid, toNullableText, toStorageSafeName } from "@/lib/listings";

export type ListingFormState = {
  error?: string;
};

const MAX_LISTING_PHOTOS = 6;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const parkingValues = ["none", "street", "assigned", "garage"] as const;

const listingSchema = z.object({
  title: z.string().trim().min(8, "Title must be at least 8 characters.").max(120),
  streetAddress: z
    .string()
    .trim()
    .min(8, "Street address must be at least 8 characters.")
    .max(180),
  crossStreet: z.string().trim().max(120),
  neighborhood: z.string().trim().max(120),
  rentMonthly: z.coerce
    .number()
    .int("Rent must be a whole dollar amount.")
    .min(200, "Rent must be at least $200.")
    .max(20000, "Rent looks too high."),
  subleaseStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid start date."),
  subleaseEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid end date."),
  leaseEndDate: z.string(),
  bedrooms: z.coerce.number().int().min(0).max(20),
  bathrooms: z.coerce.number().min(0).max(20),
  parking: z.union([z.literal(""), z.enum(parkingValues)]),
  description: z
    .string()
    .trim()
    .min(30, "Description should give a bit more detail.")
    .max(2500),
  preferredTenantNotes: z.string().trim().max(900),
  furnished: z.boolean(),
  petsAllowed: z.boolean(),
  coversFullLease: z.boolean(),
  disclaimerAccepted: z.boolean(),
});

type ListingInput = z.infer<typeof listingSchema>;

async function getCurrentUserContext() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, error: "You need to log in before posting a listing." } as const;
  }

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, school_id, email_verified_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    return {
      supabase,
      error: "Your profile is not ready yet. Finish account setup and try again.",
    } as const;
  }

  return {
    supabase,
    user,
    profile,
  } as const;
}

function parseListingForm(formData: FormData) {
  const parsed = listingSchema.safeParse({
    title: String(formData.get("title") ?? ""),
    streetAddress: String(formData.get("street_address") ?? ""),
    crossStreet: String(formData.get("cross_street") ?? ""),
    neighborhood: String(formData.get("neighborhood") ?? ""),
    rentMonthly: String(formData.get("rent_monthly") ?? ""),
    subleaseStart: String(formData.get("sublease_start") ?? ""),
    subleaseEnd: String(formData.get("sublease_end") ?? ""),
    leaseEndDate: String(formData.get("lease_end_date") ?? ""),
    bedrooms: String(formData.get("bedrooms") ?? ""),
    bathrooms: String(formData.get("bathrooms") ?? ""),
    parking: String(formData.get("parking") ?? ""),
    description: String(formData.get("description") ?? ""),
    preferredTenantNotes: String(formData.get("preferred_tenant_notes") ?? ""),
    furnished: formData.get("furnished") === "on",
    petsAllowed: formData.get("pets_allowed") === "on",
    coversFullLease: formData.get("covers_full_lease") === "on",
    disclaimerAccepted: formData.get("disclaimer_ack") === "on",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Listing details are invalid.",
    } as const;
  }

  const values = parsed.data;
  if (new Date(values.subleaseEnd) < new Date(values.subleaseStart)) {
    return { error: "Sublease end date must be after the start date." } as const;
  }
  if (!values.disclaimerAccepted) {
    return { error: "You need to confirm the lease/disclaimer checkbox." } as const;
  }

  const termIds = formData
    .getAll("term_ids")
    .map((value) => String(value))
    .filter(Boolean);

  if (termIds.some((termId) => !isUuid(termId))) {
    return { error: "One of the selected academic terms is invalid." } as const;
  }

  const removePhotoIds = formData
    .getAll("remove_photo_ids")
    .map((value) => String(value))
    .filter(Boolean);

  if (removePhotoIds.some((photoId) => !isUuid(photoId))) {
    return { error: "One of the selected photos could not be removed." } as const;
  }

  const photoFiles = formData
    .getAll("photos")
    .filter((value): value is File => value instanceof File && value.size > 0);

  if (photoFiles.some((file) => !ALLOWED_PHOTO_TYPES.has(file.type))) {
    return { error: "Photos must be JPG, PNG, GIF, or WebP." } as const;
  }
  if (photoFiles.some((file) => file.size > MAX_PHOTO_BYTES)) {
    return { error: "Each photo must be smaller than 8 MB." } as const;
  }

  return {
    values,
    termIds,
    removePhotoIds,
    photoFiles,
  } as const;
}

async function validateTerms(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  schoolId: string,
  termIds: string[],
) {
  if (!termIds.length) return true;
  const { data, error } = await supabase
    .from("academic_terms")
    .select("id")
    .in("id", termIds)
    .eq("school_id", schoolId);
  if (error) return false;
  return (data?.length ?? 0) === termIds.length;
}

async function syncListingTerms(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  listingId: string,
  schoolId: string,
  termIds: string[],
) {
  const valid = await validateTerms(supabase, schoolId, termIds);
  if (!valid) {
    return { error: "Selected academic terms are no longer valid for your school." };
  }

  const { error: deleteError } = await supabase
    .from("listing_terms")
    .delete()
    .eq("listing_id", listingId);
  if (deleteError) {
    return { error: "Couldn’t update the term tags for this listing." };
  }

  if (termIds.length) {
    const { error: insertError } = await supabase.from("listing_terms").insert(
      termIds.map((termId) => ({
        listing_id: listingId,
        term_id: termId,
      })),
    );
    if (insertError) {
      return { error: "Couldn’t save the selected term tags." };
    }
  }

  return {};
}

async function syncListingPhotos(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  options: {
    listingId: string;
    userId: string;
    removePhotoIds?: string[];
    photoFiles: File[];
  },
) {
  let photoNotice: string | null = null;

  const { data: existingPhotos, error: existingError } = await supabase
    .from("listing_photos")
    .select("id, storage_path, sort_order")
    .eq("listing_id", options.listingId)
    .order("sort_order", { ascending: true });

  if (existingError) {
    return { error: "Couldn’t read the current photo set for this listing." };
  }

  const existing = existingPhotos ?? [];
  const removable = existing.filter((photo) => options.removePhotoIds?.includes(photo.id));

  if (removable.length) {
    const storagePaths = removable
      .map((photo) => photo.storage_path)
      .filter((path): path is string => !!path);

    if (storagePaths.length) {
      const { error: storageError } = await supabase.storage
        .from("listing-photos")
        .remove(storagePaths);
      if (storageError) {
        photoNotice = "photos_partial";
      }
    }

    const { error: deleteError } = await supabase
      .from("listing_photos")
      .delete()
      .in(
        "id",
        removable.map((photo) => photo.id),
      );
    if (deleteError) {
      return { error: "Couldn’t remove the selected listing photos." };
    }
  }

  const remainingCount = existing.length - removable.length;
  if (remainingCount + options.photoFiles.length > MAX_LISTING_PHOTOS) {
    return { error: `You can upload up to ${MAX_LISTING_PHOTOS} photos per listing.` };
  }

  const rowsToInsert: Array<{
    listing_id: string;
    url: string;
    storage_path: string;
    sort_order: number;
  }> = [];

  for (const [index, file] of options.photoFiles.entries()) {
    const safeName = toStorageSafeName(file.name || `photo-${index + 1}.jpg`) || `photo-${index + 1}.jpg`;
    const storagePath = `${options.userId}/${options.listingId}/${Date.now()}-${index}-${safeName}`;
    const { error } = await supabase.storage.from("listing-photos").upload(storagePath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

    if (error) {
      photoNotice = "photos_partial";
      continue;
    }

    const { data } = supabase.storage.from("listing-photos").getPublicUrl(storagePath);
    rowsToInsert.push({
      listing_id: options.listingId,
      url: data.publicUrl,
      storage_path: storagePath,
      sort_order: remainingCount + rowsToInsert.length,
    });
  }

  if (rowsToInsert.length) {
    const { error: insertError } = await supabase.from("listing_photos").insert(rowsToInsert);
    if (insertError) {
      return { error: "Listing saved, but the uploaded photo records could not be stored." };
    }
  }

  return { notice: photoNotice };
}

function listingPayload(
  values: ListingInput,
  schoolId: string,
  userId: string,
  coordinates: {
    lat: number | null;
    lng: number | null;
  },
) {
  return {
    user_id: userId,
    school_id: schoolId,
    title: values.title.trim(),
    street_address: values.streetAddress.trim(),
    cross_street: toNullableText(values.crossStreet),
    neighborhood: toNullableText(values.neighborhood),
    lat: coordinates.lat,
    lng: coordinates.lng,
    rent_monthly: values.rentMonthly,
    sublease_start: values.subleaseStart,
    sublease_end: values.subleaseEnd,
    lease_end_date: values.leaseEndDate ? values.leaseEndDate : null,
    covers_full_lease: values.coversFullLease,
    bedrooms: values.bedrooms,
    bathrooms: values.bathrooms,
    furnished: values.furnished,
    pets_allowed: values.petsAllowed,
    parking: values.parking || null,
    description: values.description.trim(),
    preferred_tenant_notes: toNullableText(values.preferredTenantNotes),
    disclaimer_accepted_at: new Date().toISOString(),
  };
}

function appendNotice(path: string, notice?: string | null) {
  if (!notice) return path;
  const url = new URL(path, "http://localhost");
  url.searchParams.set("notice", notice);
  return `${url.pathname}${url.search}`;
}

export async function createListingAction(
  _prev: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  const context = await getCurrentUserContext();
  if ("error" in context) return { error: context.error };

  if (!context.profile.email_verified_at) {
    return { error: "Verify your email before posting a listing." };
  }

  const parsed = parseListingForm(formData);
  if ("error" in parsed) return { error: parsed.error };

  const coordinates = await resolveListingCoordinates({
    supabase: context.supabase,
    schoolId: context.profile.school_id,
    streetAddress: parsed.values.streetAddress,
    neighborhood: parsed.values.neighborhood,
  });

  const { error: insertError, data: listing } = await context.supabase
    .from("listings")
    .insert(
      listingPayload(
        parsed.values,
        context.profile.school_id,
        context.user.id,
        coordinates,
      ),
    )
    .select("id")
    .single();

  if (insertError || !listing) {
    return { error: "Couldn’t create the listing right now. Try again." };
  }

  const termsResult = await syncListingTerms(
    context.supabase,
    listing.id,
    context.profile.school_id,
    parsed.termIds,
  );
  if (termsResult.error) return { error: termsResult.error };

  const photoResult = await syncListingPhotos(context.supabase, {
    listingId: listing.id,
    userId: context.user.id,
    photoFiles: parsed.photoFiles,
  });
  if (photoResult.error) return { error: photoResult.error };

  revalidatePath("/listings");
  revalidatePath("/my-listings");

  redirect(appendNotice(`/listings/${listing.id}`, photoResult.notice));
}

export async function updateListingAction(
  listingId: string,
  _prev: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  if (!isUuid(listingId)) return { error: "That listing id is invalid." };

  const context = await getCurrentUserContext();
  if ("error" in context) return { error: context.error };

  const { data: listing, error: listingError } = await context.supabase
    .from("listings")
    .select("id, user_id, school_id")
    .eq("id", listingId)
    .maybeSingle();

  if (listingError || !listing || listing.user_id !== context.user.id) {
    return { error: "You can only edit your own listings." };
  }

  const parsed = parseListingForm(formData);
  if ("error" in parsed) return { error: parsed.error };

  const coordinates = await resolveListingCoordinates({
    supabase: context.supabase,
    schoolId: listing.school_id,
    streetAddress: parsed.values.streetAddress,
    neighborhood: parsed.values.neighborhood,
  });

  const { error: updateError } = await context.supabase
    .from("listings")
    .update(listingPayload(parsed.values, listing.school_id, context.user.id, coordinates))
    .eq("id", listingId);

  if (updateError) {
    return { error: "Couldn’t update that listing right now." };
  }

  const termsResult = await syncListingTerms(
    context.supabase,
    listingId,
    listing.school_id,
    parsed.termIds,
  );
  if (termsResult.error) return { error: termsResult.error };

  const photoResult = await syncListingPhotos(context.supabase, {
    listingId,
    userId: context.user.id,
    removePhotoIds: parsed.removePhotoIds,
    photoFiles: parsed.photoFiles,
  });
  if (photoResult.error) return { error: photoResult.error };

  revalidatePath("/listings");
  revalidatePath(`/listings/${listingId}`);
  revalidatePath(`/listings/${listingId}/edit`);
  revalidatePath("/my-listings");

  redirect(appendNotice(`/listings/${listingId}`, photoResult.notice ?? "updated"));
}

export async function updateListingStatusAction(formData: FormData) {
  const listingId = String(formData.get("listing_id") ?? "");
  const status = String(formData.get("status") ?? "");

  if (!isUuid(listingId)) {
    redirect("/my-listings");
  }
  if (!["active", "paused", "filled"].includes(status)) {
    redirect("/my-listings");
  }

  const context = await getCurrentUserContext();
  if ("error" in context) {
    redirect("/login?next=/my-listings");
  }

  await context.supabase
    .from("listings")
    .update({ status })
    .eq("id", listingId)
    .eq("user_id", context.user.id);

  revalidatePath("/listings");
  revalidatePath("/my-listings");
  revalidatePath(`/listings/${listingId}`);
  redirect("/my-listings");
}

export async function deleteListingAction(formData: FormData) {
  const listingId = String(formData.get("listing_id") ?? "");
  if (!isUuid(listingId)) {
    redirect("/my-listings");
  }

  const context = await getCurrentUserContext();
  if ("error" in context) {
    redirect("/login?next=/my-listings");
  }

  const { data: photos } = await context.supabase
    .from("listing_photos")
    .select("storage_path")
    .eq("listing_id", listingId);

  const storagePaths = (photos ?? [])
    .map((photo) => photo.storage_path)
    .filter((path): path is string => !!path);

  if (storagePaths.length) {
    await context.supabase.storage.from("listing-photos").remove(storagePaths);
  }

  await context.supabase
    .from("listings")
    .delete()
    .eq("id", listingId)
    .eq("user_id", context.user.id);

  revalidatePath("/listings");
  revalidatePath("/my-listings");
  redirect("/my-listings");
}
