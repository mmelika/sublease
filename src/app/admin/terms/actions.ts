"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type TermActionState = { error?: string };

const dateShape = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.");

const createSchema = z
  .object({
    school_id: z.string().uuid(),
    name: z.string().trim().min(2, "Name is too short.").max(80),
    kind: z.string().trim().max(40).optional().default(""),
    start_date: dateShape,
    end_date: dateShape,
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after start date.",
    path: ["end_date"],
  });

async function requireAdmin() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/terms");
  const { data: profile } = await supabase
    .from("users")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_admin) redirect("/");
  return supabase;
}

export async function createTermAction(
  _prev: TermActionState,
  formData: FormData,
): Promise<TermActionState> {
  const parsed = createSchema.safeParse({
    school_id: formData.get("school_id"),
    name: formData.get("name"),
    kind: formData.get("kind") ?? "",
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid term." };
  }

  const supabase = await requireAdmin();
  const { error } = await supabase.from("academic_terms").insert({
    school_id: parsed.data.school_id,
    name: parsed.data.name,
    kind: parsed.data.kind || null,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin/terms");
  return {};
}

export async function deleteTermAction(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;

  const supabase = await requireAdmin();
  await supabase.from("academic_terms").delete().eq("id", id);
  revalidatePath("/admin/terms");
}
