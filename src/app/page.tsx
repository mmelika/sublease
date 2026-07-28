import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function HomePage() {
  return (
    <section className="mx-auto max-w-[92rem] px-4 pb-12 pt-8 md:pt-10">
      <div className="grid gap-4 xl:grid-cols-[1.5fr_0.78fr]">
        <div className="rounded-[2rem] border border-white/55 bg-[radial-gradient(circle_at_top_left,oklch(0.9_0.08_200_/_0.88),transparent_34%),linear-gradient(155deg,oklch(0.99_0.008_96),oklch(0.95_0.025_88))] p-7 shadow-[0_55px_120px_-75px_rgba(15,23,42,0.5)] md:p-8">
          <div className="text-xs uppercase tracking-[0.26em] text-foreground/56">
            Cal Poly San Luis Obispo · students only
          </div>
          <h1 className="mt-4 max-w-5xl text-5xl font-semibold tracking-tight md:text-6xl xl:text-7xl">
            Sublease your place to another Mustang.
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-foreground/72 md:text-lg">
            Verified <span className="font-mono text-foreground">@calpoly.edu</span> accounts,
            profiles, and listing tools for Cal Poly sublease season.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/signup" className={buttonVariants({ size: "lg" })}>
              Create account
            </Link>
            <Link
              href="/listings"
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              Browse listings
            </Link>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {STATS.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/45 bg-background/65 px-4 py-3 backdrop-blur"
              >
                <div className="text-2xl font-semibold">{stat.value}</div>
                <div className="mt-1 text-xs uppercase tracking-[0.22em] text-muted-foreground">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Card>
            <CardContent className="pt-5">
              <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                School-only
              </div>
              <div className="mt-2 text-lg font-semibold">Verified network</div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Everyone inside the marketplace comes through a school email.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-5">
              <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                Calendar-ready
              </div>
              <div className="mt-2 text-lg font-semibold">Quarter + semester</div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Listings can span the transition without breaking the browsing model.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        {HOME_TILES.map((tile) => (
          <Card key={tile.title}>
            <CardContent className="pt-5">
              <div className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                {tile.kicker}
              </div>
              <div className="mt-2 text-lg font-semibold">{tile.title}</div>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{tile.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

const STATS = [
  { value: "Verified", label: "school-only access" },
  { value: "Profiles", label: "public identity layer" },
  { value: "Listings", label: "owner workflow live" },
];

const HOME_TILES = [
  {
    kicker: "Cleaner",
    title: "One place",
    body: "No more hunting through group chats or repost chains.",
  },
  {
    kicker: "Verified",
    title: "Real students",
    body: "School-only accounts and profiles add basic trust.",
  },
  {
    kicker: "Timed",
    title: "Date-aware",
    body: "Quarter and semester timing both fit the model.",
  },
  {
    kicker: "Step 1",
    title: "Verify your .edu email",
    body: "Only verified Cal Poly accounts get in.",
  },
  {
    kicker: "Step 2",
    title: "List your place, or browse",
    body: "Post rent, dates, photos, and term fit.",
  },
  {
    kicker: "Step 3",
    title: "Message on-platform",
    body: "Messaging stays on-platform with guardrails.",
  },
];
