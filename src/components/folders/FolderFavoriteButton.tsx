"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { toggleFolderFavorite } from "@/actions/folders";
import { Button } from "@/components/ui/button";

interface FolderFavoriteButtonProps {
  folderId: string;
  isFavorite: boolean;
}

export default function FolderFavoriteButton({ folderId, isFavorite }: FolderFavoriteButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const label = isFavorite ? "Remove from favorites" : "Add to favorites";

  function handleClick() {
    startTransition(async () => {
      const result = await toggleFolderFavorite(folderId);
      if (!result.success) {
        toast.error(result.error ?? "Couldn't update this folder.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={isFavorite}
      title={label}
      onClick={handleClick}
      disabled={isPending}
    >
      <Star className={cn(isFavorite && "fill-yellow-400 text-yellow-400")} />
    </Button>
  );
}
