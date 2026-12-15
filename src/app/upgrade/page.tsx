import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import UpgradePlans from "@/components/billing/UpgradePlans";
import { userCanUpgrade } from "@/lib/billing/limits";

export const metadata: Metadata = {
  title: "Upgrade | DevMind",
};

async function UpgradeContent() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/upgrade");

  // Already subscribed (also right after paying, when the page refreshes) or billing is off
  if (!(await userCanUpgrade(userId))) redirect("/settings");

  return <UpgradePlans name={session?.user?.name} email={session?.user?.email} />;
}

function UpgradeSkeleton() {
  return (
    <div className="mx-auto mt-30 grid max-w-208 gap-8 sm:grid-cols-2 sm:gap-5">
      <div className="h-120 animate-pulse rounded-2xl border bg-card" />
      <div className="h-120 animate-pulse rounded-2xl border bg-card" />
    </div>
  );
}

export default function UpgradePage() {
  return (
    <div className="mx-auto max-w-5xl py-4">
      <header className="text-center">
        <h1 className="text-3xl font-bold">Upgrade to Pro</h1>
        <p className="mt-2 text-muted-foreground">
          Choose monthly or yearly billing. You can cancel any time in settings.
        </p>
      </header>
      <h2 className="sr-only">Plans</h2>
      <Suspense fallback={<UpgradeSkeleton />}>
        <UpgradeContent />
      </Suspense>
    </div>
  );
}
