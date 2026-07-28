import { ResetForm } from "./reset-form";

export const metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        You&apos;re signed in via your reset link. Pick a new password below.
      </p>
      <div className="mt-6">
        <ResetForm />
      </div>
    </div>
  );
}
