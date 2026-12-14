import { Badge } from "@/components/ui/badge";
import type { SubscriptionStatus } from "@/generated/prisma/client";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

const STATUS_BADGES: Record<SubscriptionStatus, { label: string; variant: BadgeVariant }> = {
  NONE: { label: "None", variant: "outline" },
  CREATED: { label: "Awaiting payment", variant: "outline" },
  ACTIVE: { label: "Active", variant: "default" },
  PENDING: { label: "Payment retrying", variant: "secondary" },
  HALTED: { label: "Payment failed", variant: "destructive" },
  CANCELLED: { label: "Cancelled", variant: "outline" },
  COMPLETED: { label: "Completed", variant: "outline" },
};

interface BillingStatusBadgeProps {
  status: SubscriptionStatus;
  cancelAtPeriodEnd?: boolean;
}

export default function BillingStatusBadge({ status, cancelAtPeriodEnd = false }: BillingStatusBadgeProps) {
  // Razorpay still reports a subscription cancelled at the period end as active until then
  const { label, variant } = cancelAtPeriodEnd
    ? { label: "Cancelling", variant: "outline" as const }
    : STATUS_BADGES[status];

  return <Badge variant={variant}>{label}</Badge>;
}
