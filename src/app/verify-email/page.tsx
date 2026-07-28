import { Suspense } from "react";
import Link from "next/link";
import { ResendForm } from "./verify-form";

export const metadata = { title: "Verify email" };

export default function VerifyEmailPage() {
  return (
    <div className="flex-1 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm text-center space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Check your inbox</h1>
        <p className="text-sm text-muted-foreground">
          We sent you a verification link. Click it to activate your account and
          return here.
        </p>
        <Suspense fallback={null}>
          <ResendForm />
        </Suspense>
        <p className="text-xs text-muted-foreground">
          Wrong email?{" "}
          <Link href="/signup" className="underline">
            Go back and try again
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
