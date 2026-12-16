"use client";

import { useState, type ReactNode } from "react";
import { cn } from "cn";
import Checklist, { type ChecklistItem } from "@/components/homepage/Checklist";
import FadeIn from "@/components/homepage/FadeIn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { BillingPlan } from "@/generated/prisma/client";
import { formatInr, getYearlyMonthlyEquivalent, getYearlySaving } from "@/lib/billing/pricing";
import { BILLING_PLANS } from "@/lib/constants/billing";

interface Price {
  amount: string;
  unit?: string;
  note: string;
}

const FREE_PRICE: Price = { amount: formatInr(0), note: "Free for as long as you like" };

const YEARLY_SAVING = getYearlySaving();

const PRO_PRICES = {
  MONTHLY: {
    amount: formatInr(BILLING_PLANS.MONTHLY.priceInr),
    unit: "/month",
    note: "Billed monthly",
  },
  YEARLY: {
    amount: formatInr(BILLING_PLANS.YEARLY.priceInr),
    unit: "/year",
    note: `Works out to ${formatInr(getYearlyMonthlyEquivalent())} a month, saving ${formatInr(YEARLY_SAVING.amount)}`,
  },
} satisfies Record<BillingPlan, Price>;

const BILLING_PERIODS: readonly { value: BillingPlan; label: string; saving?: string }[] = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "YEARLY", label: "Yearly", saving: `Save ${YEARLY_SAVING.percent}%` },
];

const FREE_FEATURES: readonly ChecklistItem[] = [
  { title: "50 items" },
  { title: "3 collections" },
  { title: "Snippets, prompts, commands, notes and links" },
  { title: "Basic search" },
  { title: "File and image uploads", included: false },
  { title: "AI features", included: false },
];

const PRO_FEATURES = [
  { title: "Unlimited items" },
  { title: "Unlimited collections" },
  { title: "AI tags, summaries, code explanations and prompt optimizer" },
  { title: "File and image uploads" },
  { title: "Export as JSON or ZIP" },
  { title: "Priority support" },
] as const;

interface PriceCardProps {
  name: string;
  price: Price;
  features: readonly ChecklistItem[];
  highlighted?: boolean;
  children: ReactNode;
}

function PriceCard({ name, price, features, highlighted = false, children }: PriceCardProps) {
  return (
    <article
      className={cn(
        "relative h-full rounded-2xl border p-8",
        highlighted
          ? "border-2 border-transparent [background:linear-gradient(var(--card),var(--card))_padding-box,linear-gradient(135deg,var(--color-snippet),var(--color-prompt),var(--color-image))_border-box]"
          : "bg-card",
      )}
    >
      {highlighted && (
        <Badge className="absolute top-0 left-1/2 h-7 -translate-1/2 bg-violet-600 px-3 text-[0.8125rem] text-white">
          Most Popular
        </Badge>
      )}
      <h3 className="text-lg font-semibold">{name}</h3>
      <div aria-live={highlighted ? "polite" : undefined}>
        <p className="mt-3 flex items-baseline gap-1 text-muted-foreground">
          <span className="text-5xl font-semibold tracking-tighter text-foreground tabular-nums">
            {price.amount}
          </span>
          {price.unit}
        </p>
        <p className="mt-1 text-[0.9375rem] text-muted-foreground">{price.note}</p>
      </div>
      {children}
      <Checklist items={features} className="mt-7 text-[0.9375rem]" />
    </article>
  );
}

interface BillingToggleProps {
  plan: BillingPlan;
  onChange: (plan: BillingPlan) => void;
}

function BillingToggle({ plan, onChange }: BillingToggleProps) {
  return (
    <div
      role="group"
      aria-label="Billing period"
      className="mx-auto mt-7 flex w-fit gap-1 rounded-full border bg-card p-1"
    >
      {BILLING_PERIODS.map(({ value, label, saving }) => (
        <Button
          key={value}
          variant="ghost"
          size="lg"
          aria-pressed={plan === value}
          onClick={() => onChange(value)}
          className="rounded-full px-4 text-[0.9375rem] text-muted-foreground aria-pressed:bg-white/12 aria-pressed:text-foreground"
        >
          {label}
          {saving && <span className="text-[0.8125rem] text-emerald-400">{saving}</span>}
        </Button>
      ))}
    </div>
  );
}

interface PricingPlansProps {
  freeAction: ReactNode;
  // Gets the billing period picked in the toggle
  renderProAction: (plan: BillingPlan) => ReactNode;
  // Puts Pro above Free while the cards are stacked
  proFirstOnPhones?: boolean;
}

// The Free and Pro cards with a monthly/yearly toggle, shared by the homepage and /upgrade
export default function PricingPlans({
  freeAction,
  renderProAction,
  proFirstOnPhones = false,
}: PricingPlansProps) {
  const [plan, setPlan] = useState<BillingPlan>("MONTHLY");

  return (
    <>
      <FadeIn>
        <BillingToggle plan={plan} onChange={setPlan} />
      </FadeIn>
      <div className="mx-auto mt-12 grid max-w-208 gap-8 sm:grid-cols-2 sm:gap-5">
        <FadeIn>
          <PriceCard name="Free" price={FREE_PRICE} features={FREE_FEATURES}>
            {freeAction}
          </PriceCard>
        </FadeIn>
        <FadeIn className={cn(proFirstOnPhones && "order-first sm:order-none")}>
          <PriceCard name="Pro" price={PRO_PRICES[plan]} features={PRO_FEATURES} highlighted>
            {renderProAction(plan)}
          </PriceCard>
        </FadeIn>
      </div>
    </>
  );
}
