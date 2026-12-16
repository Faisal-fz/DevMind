import type { ReactNode } from "react";
import { LEGAL_UPDATED } from "@/lib/constants/legal";

interface LegalPageProps {
  title: string;
  intro: ReactNode;
  showUpdated?: boolean;
  children: ReactNode;
}

export default function LegalPage({ title, intro, showUpdated = true, children }: LegalPageProps) {
  return (
    <article className="mx-auto w-full max-w-3xl px-5 pt-28 pb-8 leading-relaxed text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_strong]:font-medium [&_strong]:text-foreground">
      <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h1>
      {showUpdated && <p className="mt-2 text-sm">Last updated {LEGAL_UPDATED}</p>}
      <p className="mt-6">{intro}</p>
      {children}
    </article>
  );
}
