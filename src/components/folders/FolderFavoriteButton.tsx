"use client";

import { toggleFolderFavorite } from "@/actions/folders";
import FavoriteButton from "@/components/shared/FavoriteButton";

interface FolderFavoriteButtonProps {
  folderId: string;
  isFavorite: boolean;
}

export default function FolderFavoriteButton({ folderId, isFavorite }: FolderFavoriteButtonProps) {
  return <FavoriteButton isFavorite={isFavorite} toggle={() => toggleFolderFavorite(folderId)} />;
}
