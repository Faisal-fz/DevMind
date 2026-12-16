"use client";

import CheckoutButton from "@/components/billing/CheckoutButton";
import PricingPlans from "@/components/billing/PricingPlans";
import { Button } from "@/components/ui/button";

interface UpgradePlansProps {
  name?: string | null;
  email?: string | null;
}

export default function UpgradePlans({ name, email }: UpgradePlansProps) {
  return (
    <PricingPlans
      proFirstOnPhones
      freeAction={
        <Button variant="outline" disabled className="mt-6 h-11 w-full text-base">
          Current plan
        </Button>
      }
      renderProAction={(plan) => (
        <CheckoutButton
          plan={plan}
          name={name}
          email={email}
          className="mt-6 h-11 w-full text-base sm:w-full"
        />
      )}
    />
  );
}
