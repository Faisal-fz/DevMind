"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { optimizePrompt } from "@/actions/ai";
import AiActionButton from "@/components/ai/AiActionButton";
import EditorTabButton from "@/components/shared/EditorTabButton";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import { Button } from "@/components/ui/button";
import { useAiRequest } from "@/hooks/use-ai-request";

const OPTIMIZE_ERROR = "Couldn't optimize this prompt. Please try again.";

type Tab = "original" | "optimized";

interface PromptOptimizerProps {
  content: string;
  // Called with the optimized prompt when the user accepts it; saving it is up to the caller
  onUse: (content: string) => void;
}

// Read-only prompt with an AI-improved version to compare in the same box. The result isn't saved,
// so give this a key per item: another item must not show the previous one's result.
export default function PromptOptimizer({ content, onUse }: PromptOptimizerProps) {
  const [optimized, setOptimized] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("original");
  const { isPending, run } = useAiRequest({
    request: () => optimizePrompt({ content }),
    onSuccess: (data) => showResult(data.optimizedPrompt),
    errorMessage: OPTIMIZE_ERROR,
  });

  function showResult(optimizedPrompt: string) {
    // Two identical tabs would look like a bug
    if (optimizedPrompt === content.trim()) {
      toast.info("This prompt is already clear. The AI had no changes to suggest.");
      return;
    }
    setOptimized(optimizedPrompt);
    setTab("optimized");
  }

  function handleDiscard() {
    setOptimized(null);
    setTab("original");
  }

  return (
    <div className="space-y-3">
      <MarkdownEditor
        value={tab === "optimized" && optimized !== null ? optimized : content}
        readOnly
        ariaLabel="Content"
        headerTabs={
          optimized !== null && (
            <>
              <EditorTabButton
                label="Original"
                selected={tab === "original"}
                onSelect={() => setTab("original")}
              />
              <EditorTabButton
                label="Optimized"
                selected={tab === "optimized"}
                onSelect={() => setTab("optimized")}
              />
            </>
          )
        }
        headerAction={
          optimized === null && (
            <AiActionButton
              label="Optimize"
              pendingLabel="Optimizing..."
              lockedLabel="Optimize prompt"
              onClick={run}
              isPending={isPending}
            />
          )
        }
      />
      {optimized !== null && (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={handleDiscard}>
            <X />
            Discard
          </Button>
          <Button type="button" size="sm" onClick={() => onUse(optimized)}>
            <Check />
            Use this
          </Button>
        </div>
      )}
      <p role="status" className="sr-only">
        {isPending && "Optimizing prompt"}
        {optimized !== null && "Optimized prompt ready"}
      </p>
    </div>
  );
}
