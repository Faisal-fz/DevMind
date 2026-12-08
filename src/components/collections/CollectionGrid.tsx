import CollectionCard from "@/components/dashboard/CollectionCard";
import type { CollectionSummary } from "@/lib/db/collections";

const GRID_CLASS = "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3";
const SKELETON_COUNT = 6;

interface CollectionGridProps {
  collections: CollectionSummary[];
}

export default function CollectionGrid({ collections }: CollectionGridProps) {
  if (collections.length === 0) {
    return <p className="text-sm text-muted-foreground">No collections yet.</p>;
  }

  return (
    <div className={GRID_CLASS}>
      {collections.map((collection) => (
        <CollectionCard key={collection.id} collection={collection} />
      ))}
    </div>
  );
}

export function CollectionGridSkeleton() {
  return (
    <div className={GRID_CLASS}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="h-36 animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}
