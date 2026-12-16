"use client";

import { useState } from "react";
import { PackagePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import CollectionDialog from "@/components/collections/CollectionDialog";

export default function NewCollectionDialog() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" size="lg" aria-label="New Collection" onClick={() => setOpen(true)}>
        <PackagePlus />
        <span className="hidden md:inline">New Collection</span>
      </Button>
      <CollectionDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
