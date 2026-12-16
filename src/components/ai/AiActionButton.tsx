"use client";

import { Suspense } from "react";
import { Crown, Loader2, Sparkles } from "lucide-react";
import { useAiAccess } from "@/components/ai/AiAccessContext";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";
import { UPGRADE_MESSAGES } from "@/lib/constants/billing";

const PRO_REQUIRED = "AI features require Pro subscription";

interface AiActionButtonProps {
  label: string;
  pendingLabel: string;
  // What a free user's icon-only button is for, read by screen readers; without it free users see nothing
  lockedLabel?: string;
  onClick: () => void;
  isPending: boolean;
  disabled?: boolean;
}

// AI button for an editor header or a field label: a Crown (or nothing) for free users, nothing while
// AI is unavailable
export default function AiActionButton(props: AiActionButtonProps) {
  return (
    <Suspense fallback={null}>
      <AccessAwareButton {...props} />
    </Suspense>
  );
}

// Only decides what to show; the action checks access again
function AccessAwareButton({
  label,
  pendingLabel,
  lockedLabel,
  onClick,
  isPending,
  disabled = false,
}: AiActionButtonProps) {
  const access = useAiAccess();
  if (access === "unavailable") return null;
  if (access === "locked") return lockedLabel ? <ProRequiredButton label={lockedLabel} /> : null;

  return (
    <Button type="button" variant="ghost" size="xs" onClick={onClick} disabled={disabled || isPending}>
      {isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
      {isPending ? pendingLabel : label}
    </Button>
  );
}

// Clicking offers the upgrade, since touch screens never show the tooltip
function ProRequiredButton({ label }: { label: string }) {
  const showUpgradeToast = useUpgradeToast();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`${label}. ${PRO_REQUIRED}`}
            onClick={() => showUpgradeToast(UPGRADE_MESSAGES.ai)}
          />
        }
      >
        <Crown />
      </TooltipTrigger>
      <TooltipContent>{PRO_REQUIRED}</TooltipContent>
    </Tooltip>
  );
}
