"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sanitizeMessageBody } from "@/lib/messages/sanitize";
import { isUuid } from "@/lib/listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type MessageActionState = {
  error?: string;
  flagged?: boolean;
  reasons?: string[];
};

const MESSAGE_RATE_LIMIT_PER_HOUR = 30;

const messageSchema = z.object({
  threadId: z.string().uuid(),
  body: z
    .string()
    .trim()
    .min(1, "Message can't be empty.")
    .max(4000, "Message is too long."),
});

async function hitMessageRateLimit(userId: string): Promise<number | null> {
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin.rpc("rate_limit_hit", {
      p_bucket: "message_send",
      p_subject: userId,
      p_window_seconds: 3600,
    });
    return typeof data === "number" ? data : null;
  } catch {
    return null;
  }
}

export async function startThreadAction(
  _prev: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const listingId = String(formData.get("listingId") ?? "");
  const rawBody = String(formData.get("body") ?? "");

  if (!isUuid(listingId)) return { error: "Invalid listing." };

  const parsed = messageSchema.safeParse({
    threadId: "00000000-0000-0000-0000-000000000000",
    body: rawBody,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid message." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to send messages." };

  const { data: profile } = await supabase
    .from("users")
    .select("email_verified_at")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.email_verified_at) {
    return { error: "Verify your school email before sending messages." };
  }

  const { data: listing } = await supabase
    .from("listings")
    .select("id, user_id, status")
    .eq("id", listingId)
    .maybeSingle();
  if (!listing) return { error: "That listing is no longer available." };
  if (listing.user_id === user.id) {
    return { error: "You can't message your own listing." };
  }
  if (listing.status !== "active") {
    return { error: "This listing isn't accepting messages right now." };
  }

  const hits = await hitMessageRateLimit(user.id);
  if (hits !== null && hits > MESSAGE_RATE_LIMIT_PER_HOUR) {
    return { error: "You're sending messages too quickly. Wait a bit." };
  }

  const sanitized = sanitizeMessageBody(parsed.data.body);

  const { data: existingThread } = await supabase
    .from("threads")
    .select("id")
    .eq("listing_id", listingId)
    .eq("subleasee_id", user.id)
    .maybeSingle();

  let threadId = existingThread?.id as string | undefined;

  if (!threadId) {
    const { data: created, error } = await supabase
      .from("threads")
      .insert({
        listing_id: listingId,
        subleasor_id: listing.user_id,
        subleasee_id: user.id,
      })
      .select("id")
      .single();
    if (error || !created) {
      return { error: "Couldn't start that conversation. Try again." };
    }
    threadId = created.id;
  }

  const { error: insertError } = await supabase.from("messages").insert({
    thread_id: threadId,
    sender_id: user.id,
    body: sanitized.body,
    body_flagged: sanitized.flagged,
    flag_reasons: sanitized.reasons,
  });
  if (insertError) {
    return { error: "Couldn't send that message. Try again." };
  }

  revalidatePath("/messages");
  revalidatePath(`/messages/${threadId}`);
  const suffix = sanitized.flagged ? "?flagged=1" : "";
  redirect(`/messages/${threadId}${suffix}`);
}

export async function sendMessageAction(
  _prev: MessageActionState,
  formData: FormData,
): Promise<MessageActionState> {
  const parsed = messageSchema.safeParse({
    threadId: String(formData.get("threadId") ?? ""),
    body: String(formData.get("body") ?? ""),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid message." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to send messages." };

  const { data: thread } = await supabase
    .from("threads")
    .select("id, subleasor_id, subleasee_id")
    .eq("id", parsed.data.threadId)
    .maybeSingle();
  if (!thread) return { error: "Conversation not found." };
  if (thread.subleasor_id !== user.id && thread.subleasee_id !== user.id) {
    return { error: "You're not a participant in that conversation." };
  }

  const hits = await hitMessageRateLimit(user.id);
  if (hits !== null && hits > MESSAGE_RATE_LIMIT_PER_HOUR) {
    return { error: "You're sending messages too quickly. Wait a bit." };
  }

  const sanitized = sanitizeMessageBody(parsed.data.body);

  const { error } = await supabase.from("messages").insert({
    thread_id: thread.id,
    sender_id: user.id,
    body: sanitized.body,
    body_flagged: sanitized.flagged,
    flag_reasons: sanitized.reasons,
  });
  if (error) {
    return { error: "Couldn't send that message. Try again." };
  }

  revalidatePath(`/messages/${thread.id}`);
  revalidatePath("/messages");
  return { flagged: sanitized.flagged, reasons: sanitized.reasons };
}
