"use client";

import { Suspense, useEffect, useRef } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { generateDescription } from "@/actions/ai";
import { useAiAccess } from "@/components/ai/AiAccessContext";
import ItemFormField from "@/components/items/ItemFormField";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";
import type { GenerateDescriptionInput } from "@/lib/validations/ai";

const GENERATE_ERROR = "Couldn't generate a description. Please try again.";

// The drawer only knows the item's type as a string; the action validates it
type DescriptionSource = Omit<GenerateDescriptionInput, "type"> & { type: string };

interface ItemDescriptionFieldProps {
  value: string;
  onChange: (value: string) => void;
  // The form's current values, which the description is based on
  source: DescriptionSource;
  rows: number;
  error?: string;
  disabled?: boolean;
  // Held by the form, which blocks saving while a description is on its way
  isGenerating: boolean;
  onGeneratingChange: (isGenerating: boolean) => void;
}

function hasDetails({ title, content, url, fileName }: DescriptionSource): boolean {
  return [title, content, url, fileName].some((value) => value?.trim());
}

export default function ItemDescriptionField({
  value,
  onChange,
  source,
  rows,
  error,
  disabled = false,
  isGenerating,
  onGeneratingChange,
}: ItemDescriptionFieldProps) {
  const showUpgradeToast = useUpgradeToast();
  // The form can be closed while the request runs; its result is then ignored
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  function applyDescription(description: string) {
    onChange(description);
    if (value.trim() === "") return;
    toast.success("Description replaced", {
      action: { label: "Undo", onClick: () => onChange(value) },
    });
  }

  async function handleGenerate() {
    onGeneratingChange(true);
    try {
      const result = await generateDescription(source);
      if (!isMounted.current) return;
      if (result.success && result.data) {
        applyDescription(result.data.description);
        return;
      }
      const message = result.error ?? GENERATE_ERROR;
      if (result.upgradeRequired) showUpgradeToast(message);
      else toast.error(message);
    } catch {
      if (isMounted.current) toast.error(GENERATE_ERROR);
    } finally {
      onGeneratingChange(false);
    }
  }

  return (
    <div>
      <ItemFormField
        label="Description"
        error={error}
        labelAction={
          <Suspense fallback={null}>
            <GenerateDescriptionButton
              onClick={handleGenerate}
              isGenerating={isGenerating}
              disabled={disabled || !hasDetails(source)}
            />
          </Suspense>
        }
      >
        {(props) => (
          <Textarea
            {...props}
            rows={rows}
            value={value}
            // The answer replaces the text, so typing meanwhile would be lost
            readOnly={isGenerating}
            aria-busy={isGenerating}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </ItemFormField>
      <p role="status" className="sr-only">
        {isGenerating ? "Generating description" : ""}
      </p>
    </div>
  );
}

interface GenerateDescriptionButtonProps {
  onClick: () => void;
  isGenerating: boolean;
  disabled: boolean;
}

// Hidden for users without AI access; the action checks again
function GenerateDescriptionButton({ onClick, isGenerating, disabled }: GenerateDescriptionButtonProps) {
  if (useAiAccess() !== "available") return null;

  return (
    <Button type="button" variant="ghost" size="xs" onClick={onClick} disabled={disabled || isGenerating}>
      {isGenerating ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
      {isGenerating ? "Generating..." : "Generate Description"}
    </Button>
  );
}
