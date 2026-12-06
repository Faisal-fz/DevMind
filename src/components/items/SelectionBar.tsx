"use client";

import { useState } from "react";
import { FolderInput } from "lucide-react";
import { Button } from "@/components/ui/button";
import MoveToFolderDialog from "@/components/folders/MoveToFolderDialog";
import { useItemSelection } from "@/components/items/ItemSelectionProvider";
import { formatFolderCount } from "@/lib/constants/folders";

interface SelectionBarProps {
  // Set on a folder page, so "No folder" is offered and the folder itself isn't
  currentFolderId?: string;
}

// Floating bar shown in select mode: selected count, "Move to folder" and Done
export default function SelectionBar({ currentFolderId }: SelectionBarProps) {
  const selection = useItemSelection();
  const [moveOpen, setMoveOpen] = useState(false);
  if (!selection) return null;

  const { selectMode, selectedIds, setSelectMode } = selection;
  const count = selectedIds.size;

  return (
    <>
      {selectMode && (
        <div
          role="toolbar"
          aria-label="Selected items"
          className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-xl border bg-popover p-2 pl-4 shadow-lg"
        >
          <p className="text-sm whitespace-nowrap" aria-live="polite">
            {count === 0
              ? "Select items to move"
              : `${formatFolderCount(count, "item")} selected`}
          </p>
          <Button
            size="lg"
            onClick={() => setMoveOpen(true)}
            disabled={count === 0}
          >
            <FolderInput />
            <span className="hidden sm:inline">Move to folder</span>
            <span className="sm:hidden">Move</span>
          </Button>
          <Button
            size="lg"
            variant="ghost"
            onClick={() => setSelectMode(false)}
          >
            Done
          </Button>
        </div>
      )}
      {/* Outside the select-mode check so a move that clears the selection still animates closed */}
      <MoveToFolderDialog
        open={moveOpen}
        onOpenChange={setMoveOpen}
        itemIds={[...selectedIds]}
        currentFolderId={currentFolderId}
      />
    </>
  );
}
