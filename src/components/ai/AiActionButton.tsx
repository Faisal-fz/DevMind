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
  // What a free user's icon-only button is for, read by screen readers
  lockedLabel: string;
  onClick: () => void;
  isPending: boolean;
}

// AI button for an editor header: a Crown for free users, nothing while AI is unavailable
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
}: AiActionButtonProps) {
  const access = useAiAccess();
  if (access === "unavailable") return null;
  if (access === "locked") return <ProRequiredButton label={lockedLabel} />;

  return (
    <Button type="button" variant="ghost" size="xs" onClick={onClick} disabled={isPending}>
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
