"use client";

import { SquareCheckBig } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useItemSelection } from "@/components/items/ItemSelectionProvider";

// Header toggle for select mode on the images, files and folder pages
export default function SelectModeButton() {
  const selection = useItemSelection();
  if (!selection) return null;
  const { selectMode, setSelectMode } = selection;

  return (
    <Button
      variant={selectMode ? "secondary" : "outline"}
      size="lg"
      aria-label="Select items"
      aria-pressed={selectMode}
      onClick={() => setSelectMode(!selectMode)}
    >
      <SquareCheckBig />
      <span className="hidden md:inline">Select</span>
    </Button>
  );
}
