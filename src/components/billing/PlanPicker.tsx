"use client";

import { useId, useState } from "react";
import { cn } from "cn";
import CheckoutButton from "@/components/billing/CheckoutButton";
import type { BillingPlan } from "@/generated/prisma/client";
import { formatInr, getYearlySaving } from "@/lib/billing/pricing";
import { BILLING_PLANS } from "@/lib/constants/billing";

const PLANS = Object.keys(BILLING_PLANS) as BillingPlan[];
const YEARLY_SAVING = getYearlySaving();

interface PlanPickerProps {
  name?: string | null;
  email?: string | null;
  submitLabel?: string;
}

export default function PlanPicker({ name, email, submitLabel }: PlanPickerProps) {
  const [plan, setPlan] = useState<BillingPlan>("MONTHLY");
  // Unique radio name: Next keeps previously visited routes mounted (hidden)
  const id = useId();

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">Choose a plan</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {PLANS.map((value) => {
            const info = BILLING_PLANS[value];
            const checked = value === plan;
            return (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-lg border p-4 transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
                  checked ? "border-snippet bg-snippet/10" : "hover:bg-muted/50",
                )}
              >
                <input
                  type="radio"
                  name={`${id}-plan`}
                  value={value}
                  checked={checked}
                  onChange={() => setPlan(value)}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2 text-sm font-medium">
                  {info.label}
                  {value === "YEARLY" && (
                    <span className="text-xs text-emerald-400">Save {YEARLY_SAVING.percent}%</span>
                  )}
                </span>
                <span className="text-muted-foreground">
                  <span className="text-2xl font-semibold text-foreground tabular-nums">
                    {formatInr(info.priceInr)}
                  </span>
                  /{info.interval}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <CheckoutButton plan={plan} name={name} email={email} label={submitLabel} />
    </div>
  );
}
