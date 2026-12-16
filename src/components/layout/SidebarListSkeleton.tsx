interface SidebarListSkeletonProps {
  rows: number;
}

export default function SidebarListSkeleton({ rows }: SidebarListSkeletonProps) {
  return (
    <ul className="space-y-0.5">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="h-8 animate-pulse rounded-md bg-sidebar-accent/50" />
      ))}
    </ul>
  );
}
