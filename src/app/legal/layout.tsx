import type { ReactNode } from "react";

export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <article className="mx-auto w-full max-w-3xl px-4 py-12 prose prose-sm prose-neutral dark:prose-invert max-w-none [&_h1]:text-3xl [&_h1]:font-semibold [&_h1]:tracking-tight [&_h1]:mt-0 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_p]:leading-7 [&_p]:text-foreground/80 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-1">
      {children}
    </article>
  );
}
