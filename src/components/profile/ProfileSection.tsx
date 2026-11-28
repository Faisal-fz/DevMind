import type { ReactNode } from "react";

interface ProfileSectionProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export default function ProfileSection({ title, description, children }: ProfileSectionProps) {
  return (
    <section className="rounded-xl border bg-card p-6">
      <header className="mb-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </header>
      {children}
    </section>
  );
}
