"use client";

import ItemFormField from "@/components/items/ItemFormField";
import { Input } from "@/components/ui/input";

interface ItemUrlFieldProps {
  value: string;
  onChange: (url: string) => void;
  error?: string;
  required?: boolean;
}

export default function ItemUrlField({ value, onChange, error, required }: ItemUrlFieldProps) {
  return (
    <ItemFormField label="URL" error={error}>
      {(props) => (
        <Input
          {...props}
          required={required}
          type="url"
          placeholder="https://"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </ItemFormField>
  );
}
