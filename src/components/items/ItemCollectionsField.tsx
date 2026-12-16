"use client";

import CollectionSelect from "@/components/collections/CollectionSelect";
import ItemFormField from "@/components/items/ItemFormField";
import { useCollectionOptions } from "@/hooks/use-collection-options";
import type { CollectionOption } from "@/types/collections";

interface ItemCollectionsFieldProps {
  // Selected collection ids
  value: string[];
  onChange: (collectionIds: string[]) => void;
  // Listed even if loading the collections failed
  current?: CollectionOption[];
  error?: string;
  disabled?: boolean;
}

export default function ItemCollectionsField({
  value,
  onChange,
  current,
  error,
  disabled,
}: ItemCollectionsFieldProps) {
  const options = useCollectionOptions();

  return (
    <ItemFormField label="Collections" error={error} hint={options.error ?? undefined}>
      {(props) => (
        <CollectionSelect
          {...props}
          value={value}
          onChange={onChange}
          collections={options.collections}
          current={current}
          disabled={disabled}
        />
      )}
    </ItemFormField>
  );
}
