import { isFolderItemType } from "@/lib/constants/folders";
import { hasContentField, hasLanguageField, hasUrlField } from "@/lib/constants/item-types";
import { parseTagsInput } from "@/lib/validations/items";

// What the new item and edit forms hold while typing; every text field is a string
export interface ItemFormValues {
  title: string;
  description: string;
  content: string;
  url: string;
  language: string;
  // Comma-separated
  tags: string;
  // "" for no folder
  folderId: string;
  collectionIds: string[];
}

export const EMPTY_ITEM_FORM_VALUES: ItemFormValues = {
  title: "",
  description: "",
  content: "",
  url: "",
  language: "",
  tags: "",
  folderId: "",
  collectionIds: [],
};

// The title, tags and the fields this type shows. The rest are left out, so values typed before
// switching to another type aren't used.
export function getVisibleItemFields(typeName: string, values: ItemFormValues) {
  return {
    title: values.title,
    content: hasContentField(typeName) ? values.content : undefined,
    language: hasLanguageField(typeName) ? values.language : undefined,
    url: hasUrlField(typeName) ? values.url : undefined,
    tags: parseTagsInput(values.tags),
  };
}

// The fields createItem and updateItem have in common
export function getItemFormPayload(typeName: string, values: ItemFormValues) {
  return {
    ...getVisibleItemFields(typeName, values),
    description: values.description,
    folderId: isFolderItemType(typeName) ? values.folderId : undefined,
    collectionIds: values.collectionIds,
  };
}
