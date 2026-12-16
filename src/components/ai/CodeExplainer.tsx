"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { explainCode } from "@/actions/ai";
import AiActionButton from "@/components/ai/AiActionButton";
import CodeEditor from "@/components/shared/CodeEditor";
import EditorTabButton from "@/components/shared/EditorTabButton";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";

const EXPLAIN_ERROR = "Couldn't explain this code. Please try again.";

type Tab = "code" | "explain";

interface CodeExplainerProps {
  type: string;
  content: string;
  language: string | null;
}

// Read-only code with an AI explanation in the same box. The explanation isn't saved, so give this
// a key per item: another item must not show the previous one's explanation.
export default function CodeExplainer({ type, content, language }: CodeExplainerProps) {
  const showUpgradeToast = useUpgradeToast();
  const [explanation, setExplanation] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);
  const [tab, setTab] = useState<Tab>("code");
  // The drawer can be closed while the request runs; its result is then ignored
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  async function handleExplain() {
    setIsExplaining(true);
    try {
      const result = await explainCode({ type, content, language });
      if (!isMounted.current) return;
      if (result.success && result.data) {
        setExplanation(result.data.explanation);
        setTab("explain");
        return;
      }
      const message = result.error ?? EXPLAIN_ERROR;
      if (result.upgradeRequired) showUpgradeToast(message);
      else toast.error(message);
    } catch {
      if (isMounted.current) toast.error(EXPLAIN_ERROR);
    } finally {
      setIsExplaining(false);
    }
  }

  return (
    <>
      <CodeEditor
        value={content}
        language={language}
        readOnly
        ariaLabel="Content"
        explanation={tab === "explain" ? explanation : null}
        headerTabs={
          explanation !== null && (
            <div role="tablist" aria-label="Content view" className="flex items-center gap-1">
              <EditorTabButton label="Code" selected={tab === "code"} onSelect={() => setTab("code")} />
              <EditorTabButton
                label="Explain"
                selected={tab === "explain"}
                onSelect={() => setTab("explain")}
              />
            </div>
          )
        }
        headerAction={
          explanation === null && (
            <AiActionButton
              label="Explain"
              pendingLabel="Explaining..."
              lockedLabel="Explain code"
              onClick={handleExplain}
              isPending={isExplaining}
            />
          )
        }
      />
      <p role="status" className="sr-only">
        {isExplaining && "Generating explanation"}
        {explanation !== null && "Explanation ready"}
      </p>
    </>
  );
}
