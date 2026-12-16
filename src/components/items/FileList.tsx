import FileRow from "@/components/items/FileRow";
import type { FileListItem } from "@/lib/db/items";

export const FILE_LIST_CLASS = "divide-y rounded-xl border bg-card p-1";

interface FileListProps {
  files: FileListItem[];
  // On a folder page, rows get a "remove from folder" button
  inFolder?: boolean;
}

export default function FileList({ files, inFolder }: FileListProps) {
  return (
    <ul className={FILE_LIST_CLASS}>
      {files.map((item) => (
        <FileRow key={item.id} item={item} inFolder={inFolder} />
      ))}
    </ul>
  );
}
