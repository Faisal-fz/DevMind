import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { getUserProfile } from "@/lib/db/profile";
import AccountActions from "@/components/settings/AccountActions";
import BillingSection from "@/components/settings/BillingSection";
import EditorPreferencesSection from "@/components/settings/EditorPreferencesSection";

export const metadata: Metadata = {
  title: "Settings | DevMind",
};

async function SettingsContent() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/settings");

  const profile = await getUserProfile(userId);
  // A valid JWT for a user that no longer exists (e.g. deleted in another tab)
  if (!profile) redirect("/sign-in");

  return <AccountActions hasPassword={profile.hasPassword} />;
}

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="mt-1 text-muted-foreground">Manage your plan, editor and account</p>
      </header>
      <Suspense fallback={<div className="h-56 animate-pulse rounded-xl border bg-card" />}>
        <BillingSection />
      </Suspense>
      <EditorPreferencesSection />
      <Suspense fallback={<div className="h-48 animate-pulse rounded-xl border bg-card" />}>
        <SettingsContent />
      </Suspense>
    </div>
  );
}
