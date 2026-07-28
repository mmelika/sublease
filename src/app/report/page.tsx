import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isUuid } from "@/lib/listings";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ReportForm } from "./report-form";

export const metadata = { title: "Report" };

const TARGETS = new Set(["listing", "user", "message"]);

export default async function ReportPage(props: {
  searchParams: Promise<{ type?: string; id?: string }>;
}) {
  const searchParams = await props.searchParams;
  const type = searchParams.type ?? "";
  const id = searchParams.id ?? "";
  if (!type && !id) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-14">
        <Card>
          <CardHeader>
            <CardTitle>Reporting something?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Open the listing, user profile, or conversation you want to report.
              There&apos;s a &quot;Report&quot; link on each page — that pre-fills this form for
              us.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }
  if (!TARGETS.has(type) || !isUuid(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(`/login?next=/report?type=${type}&id=${id}`);
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      <Link href="/listings" className="text-sm text-muted-foreground hover:text-foreground">
        ← Back
      </Link>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Report this {type}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Tell us what&apos;s wrong. Admins review reports manually and take action
            when needed. False reports may lose your account.
          </p>
          <ReportForm targetType={type as "listing" | "user" | "message"} targetId={id} />
        </CardContent>
      </Card>
    </div>
  );
}
