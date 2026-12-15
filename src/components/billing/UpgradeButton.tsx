import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { cn } from "cn";
import { Sparkles } from "lucide-react";
import { auth } from "@/auth";
import { buttonVariants } from "@/components/ui/button";
import { userCanUpgrade } from "@/lib/billing/limits";
import { UPGRADE_PATH } from "@/lib/constants/billing";

// A failed check shouldn't break the top bar, so the button is just left out
async function canUpgradeOrHide(userId: string): Promise<boolean> {
  try {
    return await userCanUpgrade(userId);
  } catch (error) {
    console.error("Failed to check whether to show the upgrade button:", error);
    return false;
  }
}

async function UpgradeLink() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId || !(await canUpgradeOrHide(userId))) return null;

  return (
    <Link
      href={UPGRADE_PATH}
      aria-label="Upgrade"
      className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "text-muted-foreground")}
    >
      <Sparkles aria-hidden />
      <span className="hidden md:inline">Upgrade</span>
    </Link>
  );
}

// Top bar link to /upgrade, only for free users while billing is on
export default function UpgradeButton() {
  return (
    <Suspense fallback={null}>
      <UpgradeLink />
    </Suspense>
  );
}
