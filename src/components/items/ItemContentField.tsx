"use client";

import ItemFormField from "@/components/items/ItemFormField";
import CodeEditor from "@/components/shared/CodeEditor";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import { isCodeItemType } from "@/lib/constants/item-types";

interface ItemContentFieldProps {
  typeName: string;
  value: string;
  onChange: (content: string) => void;
  // Highlights the code of snippets and commands
  language: string;
  error?: string;
}

// The code editor for snippets and commands, the markdown editor for prompts and notes
export default function ItemContentField({
  typeName,
  value,
  onChange,
  language,
  error,
}: ItemContentFieldProps) {
  return (
    <ItemFormField label="Content" error={error}>
      {(props) =>
        isCodeItemType(typeName) ? (
          <CodeEditor
            value={value}
            language={language}
            onChange={onChange}
            ariaLabel="Content"
            invalid={props["aria-invalid"]}
          />
        ) : (
          <MarkdownEditor
            id={props.id}
            aria-describedby={props["aria-describedby"]}
            value={value}
            onChange={onChange}
            ariaLabel="Content"
            invalid={props["aria-invalid"]}
          />
        )
      }
    </ItemFormField>
  );
}
