import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ProfileAvatar } from "@/components/profile-avatar";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { isUuid } from "@/lib/listings";
import { getPublicProfileName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ThreadView } from "./thread-view";

export const metadata = { title: "Conversation" };

export default async function ThreadPage(props: {
  params: Promise<{ threadId: string }>;
  searchParams: Promise<{ flagged?: string }>;
}) {
  const [{ threadId }, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);
  if (!isUuid(threadId)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/messages/${threadId}`);

  const { data: thread } = await supabase
    .from("threads")
    .select("id, listing_id, subleasor_id, subleasee_id, created_at")
    .eq("id", threadId)
    .maybeSingle();
  if (!thread) notFound();
  if (thread.subleasor_id !== user.id && thread.subleasee_id !== user.id) {
    notFound();
  }

  const otherId =
    thread.subleasor_id === user.id ? thread.subleasee_id : thread.subleasor_id;

  const [listingResult, otherResult, messagesResult] = await Promise.all([
    supabase
      .from("listings")
      .select("id, title, neighborhood, street_address, status, user_id")
      .eq("id", thread.listing_id)
      .maybeSingle(),
    supabase
      .from("users")
      .select("id, display_name, full_name, email, profile_photo_url, major, grad_year")
      .eq("id", otherId)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, thread_id, sender_id, body, body_flagged, flag_reasons, created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true })
      .limit(500),
  ]);

  const listing = listingResult.data;
  const other = otherResult.data;
  const messages = messagesResult.data ?? [];
  const otherName = other ? getPublicProfileName(other) : "Student";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-8">
      <Link
        href="/messages"
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← All conversations
      </Link>

      <Card>
        <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <ProfileAvatar name={otherName} url={other?.profile_photo_url} size="md" />
            <div>
              <div className="font-medium">{otherName}</div>
              <div className="text-xs text-muted-foreground">
                {[other?.major, other?.grad_year ? `Class of ${other.grad_year}` : null]
                  .filter(Boolean)
                  .join(" · ") || "Cal Poly student"}
              </div>
            </div>
          </div>
          <div className="space-y-1 text-sm sm:text-right">
            <div className="font-medium">
              {listing ? (
                <Link href={`/listings/${listing.id}`} className="hover:underline">
                  {listing.title}
                </Link>
              ) : (
                "Listing unavailable"
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              {listing?.neighborhood || listing?.street_address || ""}
            </div>
            {listing && listing.status !== "active" && (
              <Badge variant="outline" className="border-amber-400/60 text-amber-700">
                {listing.status}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <ThreadView
        threadId={thread.id}
        currentUserId={user.id}
        initialMessages={messages}
        initialFlaggedNotice={searchParams.flagged === "1"}
      />
    </div>
  );
}
