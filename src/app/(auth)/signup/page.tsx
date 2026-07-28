import { SignupForm } from "./signup-form";

export const metadata = { title: "Sign up" };

export default function SignupPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Only current Cal Poly SLO students can sign up.
      </p>
      <div className="mt-6">
        <SignupForm />
      </div>
    </div>
  );
}
