// An item as the command palette searches it
export interface SearchItem {
  id: string;
  title: string;
  typeName: string;
  // Start of the text content, the link URL or the file name
  preview: string | null;
}

// A collection as the command palette searches it
export interface SearchCollection {
  id: string;
  name: string;
  itemCount: number;
}

export interface SearchData {
  items: SearchItem[];
  collections: SearchCollection[];
}

export interface SearchDataResult {
  success: boolean;
  data?: SearchData;
  error?: string;
}
