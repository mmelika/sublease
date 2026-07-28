"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isUuid } from "@/lib/listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ReportActionState = { error?: string; notice?: string };

const REPORT_TARGET_TYPES = ["listing", "user", "message"] as const;

const reportSchema = z.object({
  target_type: z.enum(REPORT_TARGET_TYPES),
  target_id: z.string().refine(isUuid, "Invalid target"),
  reason: z
    .string()
    .trim()
    .min(1, "Pick a reason.")
    .max(80, "Reason is too long."),
  notes: z.string().trim().max(2000).optional().default(""),
});

export async function submitReportAction(
  _prev: ReportActionState,
  formData: FormData,
): Promise<ReportActionState> {
  const parsed = reportSchema.safeParse({
    target_type: formData.get("target_type"),
    target_id: formData.get("target_id"),
    reason: formData.get("reason"),
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid report." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please log in to send a report." };
  }

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: parsed.data.target_type,
    target_id: parsed.data.target_id,
    reason: parsed.data.reason,
    notes: parsed.data.notes || null,
  });

  if (error) {
    return { error: "Couldn't send that report. Try again." };
  }

  redirect("/report/thanks");
}
