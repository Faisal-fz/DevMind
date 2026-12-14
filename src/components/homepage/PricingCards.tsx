"use client";

import { useState, type ReactNode } from "react";
import { cn } from "cn";
import Checklist, { type ChecklistItem } from "@/components/homepage/Checklist";
import CtaLink from "@/components/homepage/CtaLink";
import FadeIn from "@/components/homepage/FadeIn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatInr, getYearlyMonthlyEquivalent, getYearlySaving } from "@/lib/billing/pricing";
import { BILLING_PLANS } from "@/lib/constants/billing";
import { GET_STARTED_LINK } from "@/lib/constants/homepage";

interface Price {
  amount: string;
  unit?: string;
  note: string;
}

const FREE_PRICE: Price = { amount: formatInr(0), note: "Free for as long as you like" };

const YEARLY_SAVING = getYearlySaving();

const PRO_PRICES = {
  monthly: {
    amount: formatInr(BILLING_PLANS.MONTHLY.priceInr),
    unit: "/month",
    note: "Billed monthly",
  },
  yearly: {
    amount: formatInr(BILLING_PLANS.YEARLY.priceInr),
    unit: "/year",
    note: `Works out to ${formatInr(getYearlyMonthlyEquivalent())} a month, saving ${formatInr(YEARLY_SAVING.amount)}`,
  },
} satisfies Record<string, Price>;

type BillingPeriod = keyof typeof PRO_PRICES;

const BILLING_PERIODS: readonly { value: BillingPeriod; label: string; saving?: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly", saving: `Save ${YEARLY_SAVING.percent}%` },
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
  period: BillingPeriod;
  onChange: (period: BillingPeriod) => void;
}

function BillingToggle({ period, onChange }: BillingToggleProps) {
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
          aria-pressed={period === value}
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

export default function PricingCards() {
  const [period, setPeriod] = useState<BillingPeriod>("monthly");

  return (
    <>
      <FadeIn>
        <BillingToggle period={period} onChange={setPeriod} />
      </FadeIn>
      <div className="mx-auto mt-12 grid max-w-208 gap-8 sm:grid-cols-2 sm:gap-5">
        <FadeIn>
          <PriceCard name="Free" price={FREE_PRICE} features={FREE_FEATURES}>
            <CtaLink href={GET_STARTED_LINK.href} variant="outline" className="mt-6 w-full">
              {GET_STARTED_LINK.label}
            </CtaLink>
          </PriceCard>
        </FadeIn>
        <FadeIn>
          <PriceCard name="Pro" price={PRO_PRICES[period]} features={PRO_FEATURES} highlighted>
            <CtaLink href={GET_STARTED_LINK.href} className="mt-6 w-full">
              Get Pro
            </CtaLink>
          </PriceCard>
        </FadeIn>
      </div>
    </>
  );
}
