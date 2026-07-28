export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex-1 overflow-hidden px-4 py-6 md:px-6">
      <div className="mx-auto grid min-h-full w-full max-w-7xl items-stretch gap-5 xl:grid-cols-[0.9fr_0.8fr]">
        <div className="hidden rounded-[2rem] border border-white/50 bg-[radial-gradient(circle_at_top_left,oklch(0.9_0.08_200_/_0.9),transparent_38%),linear-gradient(160deg,oklch(0.98_0.01_95),oklch(0.94_0.03_85))] p-8 shadow-[0_50px_120px_-70px_rgba(15,23,42,0.42)] xl:flex xl:flex-col xl:justify-between">
          <div>
            <div className="text-xs uppercase tracking-[0.32em] text-foreground/55">
              Sublease.slo
            </div>
            <h1 className="mt-4 max-w-md text-4xl font-semibold tracking-tight text-foreground">
              Student housing, inside the network.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-foreground/72">
              Verified emails, profiles, and listing tools for Cal Poly sublease season.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {["Verified", "Profiles", "Listings"].map((item) => (
              <div
                key={item}
                className="rounded-2xl border border-white/50 bg-background/60 px-4 py-4 text-sm font-medium text-foreground/75 backdrop-blur"
              >
                {item}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center">
          <div className="w-full max-w-md rounded-[2rem] border border-white/45 bg-background/82 p-6 shadow-[0_40px_120px_-70px_rgba(15,23,42,0.5)] backdrop-blur-xl md:p-7">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
