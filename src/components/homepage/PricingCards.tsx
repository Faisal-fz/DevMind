"use client";

import PricingPlans from "@/components/billing/PricingPlans";
import CtaLink from "@/components/homepage/CtaLink";
import { GET_STARTED_LINK } from "@/lib/constants/homepage";

export default function PricingCards() {
  return (
    <PricingPlans
      freeAction={
        <CtaLink href={GET_STARTED_LINK.href} variant="outline" className="mt-6 w-full">
          {GET_STARTED_LINK.label}
        </CtaLink>
      }
      renderProAction={() => (
        <CtaLink href={GET_STARTED_LINK.href} className="mt-6 w-full">
          Get Pro
        </CtaLink>
      )}
    />
  );
}
