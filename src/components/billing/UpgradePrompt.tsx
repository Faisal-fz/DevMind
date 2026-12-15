import Link from "next/link";
import { cn } from "cn";
import Checklist from "@/components/homepage/Checklist";
import { buttonVariants } from "@/components/ui/button";
import { formatInr } from "@/lib/billing/pricing";
import { BILLING_PLANS, UPGRADE_PATH } from "@/lib/constants/billing";
import {
  ITEM_TYPE_BG_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeLabel,
  type ItemTypeName,
} from "@/lib/constants/item-types";

const PRO_BENEFITS = [
  { title: "File and image uploads" },
  { title: "Unlimited items" },
  { title: "Unlimited collections" },
];

interface UpgradePromptProps {
  typeName: ItemTypeName;
}

// Shown instead of a Pro-only item type's page
export default function UpgradePrompt({ typeName }: UpgradePromptProps) {
  const Icon = ITEM_TYPE_ICONS[typeName];
  const label = getItemTypeLabel(typeName);
  const { MONTHLY, YEARLY } = BILLING_PLANS;

  return (
    <section className="mx-auto mt-8 flex max-w-md flex-col items-center rounded-xl border bg-card p-8 text-center">
      <div className={cn("rounded-full p-4", ITEM_TYPE_BG_COLORS[typeName])}>
        <Icon className={cn("size-8", ITEM_TYPE_TEXT_COLORS[typeName])} aria-hidden />
      </div>
      <h1 className="mt-4 text-2xl font-bold">{label} are a Pro feature</h1>
      <p className="mt-2 text-muted-foreground">
        Upgrade to Pro to upload and browse your {label.toLowerCase()} in DevMind.
      </p>
      <Checklist items={PRO_BENEFITS} className="mt-6 text-left" />
      <p className="mt-6 text-sm text-muted-foreground">
        {formatInr(MONTHLY.priceInr)}/{MONTHLY.interval} or {formatInr(YEARLY.priceInr)}/
        {YEARLY.interval}
      </p>
      <Link href={UPGRADE_PATH} className={cn(buttonVariants(), "mt-4 w-full")}>
        Upgrade to Pro
      </Link>
    </section>
  );
}
