import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { getProfileStats, getUserProfile } from "@/lib/db/profile";
import ProfileInfo from "@/components/profile/ProfileInfo";
import ProfileStats from "@/components/profile/ProfileStats";
import AccountActions from "@/components/profile/AccountActions";

export const metadata: Metadata = {
  title: "Profile | DevMind",
};

async function ProfileContent() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/profile");

  const [profile, stats] = await Promise.all([getUserProfile(userId), getProfileStats(userId)]);
  // A valid JWT for a user that no longer exists (e.g. deleted in another tab)
  if (!profile) redirect("/sign-in");

  return (
    <>
      <ProfileInfo profile={profile} />
      <ProfileStats stats={stats} />
      <AccountActions hasPassword={profile.hasPassword} />
    </>
  );
}

function ProfileSkeleton() {
  return (
    <>
      <div className="h-[152px] animate-pulse rounded-xl border bg-card" />
      <div className="h-80 animate-pulse rounded-xl border bg-card" />
      <div className="h-48 animate-pulse rounded-xl border bg-card" />
    </>
  );
}

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Profile</h1>
        <p className="mt-1 text-muted-foreground">Your account details and usage</p>
      </header>
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
