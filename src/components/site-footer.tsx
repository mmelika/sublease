import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-white/35 bg-background/58 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[92rem] flex-col gap-3 px-4 py-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
        <p className="max-w-2xl">
          Not a broker, not a landlord. Users are responsible for their own leases.
          {" "}
          <Link href="/legal/sublease-disclaimer" className="underline">
            Sublease disclaimer
          </Link>
          .
        </p>
        <nav className="flex gap-4">
          <Link href="/legal/terms" className="hover:underline">
            Terms
          </Link>
          <Link href="/legal/privacy" className="hover:underline">
            Privacy
          </Link>
          <Link href="/report" className="hover:underline">
            Report
          </Link>
        </nav>
      </div>
    </footer>
  );
}
