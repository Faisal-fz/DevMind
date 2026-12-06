"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { moveItemsToFolder } from "@/actions/items";
import { useItemSelection } from "@/components/items/ItemSelectionProvider";
import { formatFolderCount } from "@/lib/constants/folders";

interface MoveTarget {
  id: string;
  name: string;
}

interface MoveItems {
  // Resolves true when the items were moved; null target takes them out of their folders
  moveItems: (itemIds: string[], target: MoveTarget | null) => Promise<boolean>;
  isPending: boolean;
}

// Shared by drag-and-drop and the "Move to folder" dialog: moves, toasts, refreshes the lists
export function useMoveItems(): MoveItems {
  const router = useRouter();
  const selection = useItemSelection();
  const [isPending, startTransition] = useTransition();

  function moveItems(itemIds: string[], target: MoveTarget | null): Promise<boolean> {
    return new Promise((resolve) => {
      startTransition(async () => {
        try {
          const result = await moveItemsToFolder(itemIds, target?.id ?? null);
          if (!result.success || !result.data) {
            toast.error(result.error ?? "Couldn't move these items.");
            resolve(false);
            return;
          }
          const items = formatFolderCount(result.data.moved, "item");
          toast.success(target ? `Moved ${items} to ${target.name}` : `Moved ${items} out of the folder`);
          selection?.clearSelection();
          router.refresh();
          resolve(true);
        } catch {
          toast.error("Couldn't move these items. Please try again.");
          resolve(false);
        }
      });
    });
  }

  return { moveItems, isPending };
}
