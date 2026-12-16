"use client";

import { Suspense, useState, useTransition } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { generateAutoTags } from "@/actions/ai";
import { useAiAccess } from "@/components/ai/AiAccessContext";
import ItemFormField from "@/components/items/ItemFormField";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";
import { parseTagsInput } from "@/lib/validations/items";

const SUGGEST_ERROR = "Couldn't suggest tags. Please try again.";

interface ItemTagsFieldProps {
  // Comma-separated, as typed
  value: string;
  onChange: (value: string) => void;
  // What the suggestions are based on
  title: string;
  content: string;
  error?: string;
  disabled?: boolean;
}

// Leaves out suggestions the item already has, whatever their case
function getNewTags(suggestions: string[], value: string): string[] {
  const current = new Set(parseTagsInput(value).map((tag) => tag.toLowerCase()));
  return suggestions.filter((tag) => !current.has(tag));
}

export default function ItemTagsField({
  value,
  onChange,
  title,
  content,
  error,
  disabled = false,
}: ItemTagsFieldProps) {
  const showUpgradeToast = useUpgradeToast();
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isSuggesting, startTransition] = useTransition();
  const newTags = getNewTags(suggestions, value);
  const hasInput = title.trim() !== "" || content.trim() !== "";

  function handleSuggest() {
    startTransition(async () => {
      try {
        const result = await generateAutoTags({ title, content });
        if (!result.success || !result.data) {
          const message = result.error ?? SUGGEST_ERROR;
          if (result.upgradeRequired) showUpgradeToast(message);
          else toast.error(message);
          return;
        }
        setSuggestions(result.data.tags);
        if (getNewTags(result.data.tags, value).length === 0) toast.info("No new tags to suggest");
      } catch {
        toast.error(SUGGEST_ERROR);
      }
    });
  }

  function removeSuggestion(tag: string) {
    setSuggestions((current) => current.filter((suggestion) => suggestion !== tag));
  }

  function acceptSuggestion(tag: string) {
    onChange([...parseTagsInput(value), tag].join(", "));
    removeSuggestion(tag);
  }

  return (
    <div className="space-y-2">
      <ItemFormField
        label="Tags"
        hint="Separate tags with commas"
        error={error}
        labelAction={
          <Suspense fallback={null}>
            <SuggestTagsButton
              onClick={handleSuggest}
              isSuggesting={isSuggesting}
              disabled={disabled || !hasInput}
            />
          </Suspense>
        }
      >
        {(props) => (
          <Input
            {...props}
            placeholder="react, hooks"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        )}
      </ItemFormField>

      {newTags.length > 0 && (
        <ul aria-label="Suggested tags" className="flex flex-wrap gap-1.5">
          {newTags.map((tag) => (
            <li key={tag} className="max-w-full">
              <TagSuggestion
                tag={tag}
                onAccept={() => acceptSuggestion(tag)}
                onReject={() => removeSuggestion(tag)}
                disabled={disabled}
              />
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="sr-only">
        {newTags.length > 0 ? `${newTags.length} suggested tags` : ""}
      </p>
    </div>
  );
}

interface SuggestTagsButtonProps {
  onClick: () => void;
  isSuggesting: boolean;
  disabled: boolean;
}

// Hidden for users without AI access; the action checks again
function SuggestTagsButton({ onClick, isSuggesting, disabled }: SuggestTagsButtonProps) {
  if (useAiAccess() !== "available") return null;

  return (
    <Button type="button" variant="ghost" size="xs" onClick={onClick} disabled={disabled || isSuggesting}>
      <Sparkles />
      {isSuggesting ? "Suggesting..." : "Suggest Tags"}
    </Button>
  );
}

interface TagSuggestionProps {
  tag: string;
  onAccept: () => void;
  onReject: () => void;
  disabled: boolean;
}

function TagSuggestion({ tag, onAccept, onReject, disabled }: TagSuggestionProps) {
  return (
    <Badge variant="outline" className="h-7 max-w-full border-dashed pr-0.5">
      <span className="truncate">{tag}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={`Add tag ${tag}`}
        onClick={onAccept}
        disabled={disabled}
      >
        <Check />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={`Dismiss tag ${tag}`}
        onClick={onReject}
        disabled={disabled}
      >
        <X />
      </Button>
    </Badge>
  );
}
