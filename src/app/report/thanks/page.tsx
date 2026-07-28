import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Report received" };

export default function ReportThanksPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-14">
      <Card>
        <CardHeader>
          <CardTitle>Thanks — we got it</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            Your report is in the queue. An admin will review it manually. We
            don&apos;t share your identity with the person you reported.
          </p>
          <Link href="/listings" className={buttonVariants({ variant: "outline" })}>
            Back to listings
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
