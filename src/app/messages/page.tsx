import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getPublicProfileName } from "@/lib/profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Messages" };

const INBOX_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatInboxTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "";
  return INBOX_FORMATTER.format(date);
}

export default async function MessagesInboxPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/messages");

  const { data: threads } = await supabase
    .from("threads")
    .select(
      "id, listing_id, subleasor_id, subleasee_id, updated_at, created_at",
    )
    .or(`subleasor_id.eq.${user.id},subleasee_id.eq.${user.id}`)
    .order("updated_at", { ascending: false })
    .limit(100);

  const threadList = threads ?? [];

  if (threadList.length === 0) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>No conversations yet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              When you message a listing owner — or someone messages you —
              it&apos;ll show up here.
            </p>
            <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
              Browse listings
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const listingIds = Array.from(new Set(threadList.map((t) => t.listing_id)));
  const otherIds = Array.from(
    new Set(
      threadList.map((t) =>
        t.subleasor_id === user.id ? t.subleasee_id : t.subleasor_id,
      ),
    ),
  );

  const [listingsResult, othersResult, latestResult] = await Promise.all([
    supabase
      .from("listings")
      .select("id, title, neighborhood, street_address")
      .in("id", listingIds),
    supabase
      .from("users")
      .select("id, display_name, full_name, email, profile_photo_url")
      .in("id", otherIds),
    supabase
      .from("messages")
      .select("id, thread_id, body, body_flagged, sender_id, created_at")
      .in(
        "thread_id",
        threadList.map((t) => t.id),
      )
      .order("created_at", { ascending: false }),
  ]);

  const listingsById = new Map(
    (listingsResult.data ?? []).map((row) => [row.id, row]),
  );
  const usersById = new Map(
    (othersResult.data ?? []).map((row) => [row.id, row]),
  );

  const latestByThread = new Map<
    string,
    { body: string; body_flagged: boolean; sender_id: string; created_at: string }
  >();
  for (const msg of latestResult.data ?? []) {
    if (!latestByThread.has(msg.thread_id)) {
      latestByThread.set(msg.thread_id, msg);
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        On-platform conversations stay here so you can always come back.
      </p>

      <div className="mt-6 space-y-3">
        {threadList.map((thread) => {
          const listing = listingsById.get(thread.listing_id);
          const otherId =
            thread.subleasor_id === user.id
              ? thread.subleasee_id
              : thread.subleasor_id;
          const other = usersById.get(otherId);
          const latest = latestByThread.get(thread.id);
          const preview = latest
            ? `${latest.sender_id === user.id ? "You: " : ""}${latest.body}`
            : "No messages yet.";
          const role = thread.subleasor_id === user.id ? "Inquiry" : "You asked";
          const otherName = other ? getPublicProfileName(other) : "Student";

          return (
            <Link
              key={thread.id}
              href={`/messages/${thread.id}`}
              className="block"
            >
              <Card className="transition-colors hover:border-primary/40">
                <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{role}</Badge>
                      <span className="text-sm font-medium">{otherName}</span>
                      {latest?.body_flagged && (
                        <Badge variant="outline" className="border-amber-400/60 text-amber-700">
                          Filtered
                        </Badge>
                      )}
                    </div>
                    <div className="mt-2 truncate text-sm text-muted-foreground">
                      {listing?.title ?? "Listing unavailable"}
                    </div>
                    <div className="mt-1 truncate text-sm text-foreground/80">
                      {preview}
                    </div>
                  </div>
                  <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground sm:text-right">
                    {formatInboxTime(latest?.created_at ?? thread.updated_at)}
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
