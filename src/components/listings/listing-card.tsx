import Image from "next/image";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { formatBedsBaths, formatCurrency, formatDateRange } from "@/lib/listings";

interface ListingOwner {
  name: string;
  major?: string | null;
  gradYear?: number | null;
}

interface ListingCardProps {
  href: string;
  title: string;
  neighborhood?: string | null;
  streetAddress: string;
  rentMonthly: number;
  bedrooms: number;
  bathrooms: number;
  subleaseStart: string;
  subleaseEnd: string;
  furnished: boolean;
  photoUrl?: string | null;
  owner?: ListingOwner | null;
  status?: string | null;
}

function formatListingStatusLabel(status: string | null | undefined) {
  switch (status) {
    case "active":
      return "Active";
    case "paused":
      return "Paused";
    case "filled":
      return "Filled";
    case "expired":
      return "Expired";
    default:
      return null;
  }
}

export function ListingCard({
  href,
  title,
  neighborhood,
  streetAddress,
  rentMonthly,
  bedrooms,
  bathrooms,
  subleaseStart,
  subleaseEnd,
  furnished,
  photoUrl,
  owner,
  status,
}: ListingCardProps) {
  const statusLabel = formatListingStatusLabel(status);
  const topMeta = [statusLabel, furnished ? "Furnished" : null].filter(Boolean).join(" · ");

  return (
    <Link href={href} className="group block">
      <Card className="overflow-hidden border-white/60 transition-transform duration-200 group-hover:-translate-y-0.5">
        <div className="relative h-52 overflow-hidden border-b border-border/70 bg-[linear-gradient(135deg,oklch(0.89_0.04_200),oklch(0.97_0.02_85),oklch(0.8_0.06_165))]">
          {photoUrl ? (
            <Image
              src={photoUrl}
              alt={title}
              fill
              sizes="(min-width: 1280px) 24rem, (min-width: 768px) 45vw, 100vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              unoptimized
            />
          ) : (
            <div className="flex h-full flex-col justify-end p-5 text-foreground/80">
              <div>
                <div className="text-xs uppercase tracking-[0.28em] text-foreground/55">
                  Cal Poly SLO
                </div>
                <div className="mt-2 max-w-xs text-2xl font-semibold leading-tight">
                  {neighborhood || "Near campus"}
                </div>
              </div>
            </div>
          )}
          {topMeta && (
            <div className="absolute inset-x-0 top-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.62),rgba(15,23,42,0.04))] px-4 py-3 text-[0.68rem] font-medium uppercase tracking-[0.22em] text-white/92">
              {topMeta}
            </div>
          )}
        </div>
        <CardContent className="space-y-3 pt-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold leading-tight">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {neighborhood || streetAddress}
              </p>
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold">{formatCurrency(rentMonthly)}</div>
              <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                per month
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>{formatBedsBaths(bedrooms, bathrooms)}</span>
            <span>{formatDateRange(subleaseStart, subleaseEnd)}</span>
          </div>

          {owner && (
            <div className="flex items-center justify-between border-t border-border/70 pt-4 text-sm">
              <div>
                <div className="font-medium text-foreground">{owner.name}</div>
                <div className="text-muted-foreground">
                  {[owner.major, owner.gradYear ? `’${String(owner.gradYear).slice(-2)}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              <span className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
                View
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
