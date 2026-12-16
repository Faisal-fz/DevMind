"use client";

import { toast } from "sonner";
import { generateDescription } from "@/actions/ai";
import AiActionButton from "@/components/ai/AiActionButton";
import ItemFormField from "@/components/items/ItemFormField";
import { Textarea } from "@/components/ui/textarea";
import { useAiRequest } from "@/hooks/use-ai-request";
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
  // Lets the form block saving while a description is on its way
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
  onGeneratingChange,
}: ItemDescriptionFieldProps) {
  function applyDescription(description: string) {
    onChange(description);
    if (value.trim() === "") return;
    toast.success("Description replaced", {
      action: { label: "Undo", onClick: () => onChange(value) },
    });
  }

  const { isPending: isGenerating, run } = useAiRequest({
    request: () => generateDescription(source),
    onSuccess: (data) => applyDescription(data.description),
    errorMessage: GENERATE_ERROR,
    onPendingChange: onGeneratingChange,
  });

  return (
    <div>
      <ItemFormField
        label="Description"
        error={error}
        labelAction={
          <AiActionButton
            label="Generate Description"
            pendingLabel="Generating..."
            onClick={run}
            isPending={isGenerating}
            disabled={disabled || !hasDetails(source)}
          />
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
