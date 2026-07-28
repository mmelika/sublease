import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteTermAction } from "./actions";
import { CreateTermForm } from "./create-term-form";

export const metadata = { title: "Admin · Academic terms" };

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatDate(value: string) {
  return DATE_FORMATTER.format(new Date(value));
}

export default async function AdminTermsPage() {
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

  const [schoolsResult, termsResult] = await Promise.all([
    supabase.from("schools").select("id, name").order("name"),
    supabase
      .from("academic_terms")
      .select("id, school_id, name, kind, start_date, end_date")
      .order("start_date", { ascending: true }),
  ]);

  const schools = schoolsResult.data ?? [];
  const terms = termsResult.data ?? [];
  const schoolNameById = new Map(schools.map((s) => [s.id, s.name]));

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10">
      <div className="mb-6">
        <div className="text-xs uppercase tracking-[0.28em] text-muted-foreground">
          Admin
        </div>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Academic terms
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Add or remove the terms students can tag on their listings.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Add a term</CardTitle>
          </CardHeader>
          <CardContent>
            <CreateTermForm schools={schools} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>All terms ({terms.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {terms.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No terms yet. Seed a few using the form.
              </p>
            ) : (
              terms.map((term) => (
                <div
                  key={term.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/60 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{term.name}</span>
                      {term.kind && (
                        <Badge variant="secondary">{term.kind}</Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {schoolNameById.get(term.school_id) ?? "—"} ·{" "}
                      {formatDate(term.start_date)} → {formatDate(term.end_date)}
                    </div>
                  </div>
                  <form action={deleteTermAction}>
                    <input type="hidden" name="id" value={term.id} />
                    <Button
                      type="submit"
                      variant="destructive"
                      size="sm"
                    >
                      Delete
                    </Button>
                  </form>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
