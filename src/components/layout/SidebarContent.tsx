import { Suspense } from "react";
import Link from "next/link";
import { Layers, LayoutDashboard } from "lucide-react";
import SidebarLink from "@/components/layout/SidebarLink";
import SidebarSection from "@/components/layout/SidebarSection";
import SidebarTypeList, { SidebarTypeListSkeleton } from "@/components/layout/SidebarTypeList";
import SidebarCollectionList, {
  SidebarCollectionListSkeleton,
} from "@/components/layout/SidebarCollectionList";
import SidebarFolderList, {
  SidebarFolderListSkeleton,
} from "@/components/layout/SidebarFolderList";
import SidebarUser,{ SidebarUserSkeleton } from "@/components/layout/SidebarUser";

export default function SidebarContent() {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-4">
        <Link href="/dashboard" title="DevMind" className="flex items-center gap-2.5 font-semibold">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <Layers className="size-4" />
          </span>
          <span className="in-data-[collapsed]:hidden">DevMind</span>
        </Link>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-2 py-3">
        {/* SidebarLink reads the pathname, which isn't known when pages like /collections/[id] are prerendered */}
        <Suspense fallback={<div className="h-8 animate-pulse rounded-md bg-sidebar-accent/50" />}>
          <SidebarLink
            href="/dashboard"
            title="Dashboard"
            className="in-data-[collapsed]:justify-center in-data-[collapsed]:py-2"
          >
            <LayoutDashboard className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate in-data-[collapsed]:hidden">Dashboard</span>
          </SidebarLink>
        </Suspense>
        <SidebarSection title="Types">
          <Suspense fallback={<SidebarTypeListSkeleton />}>
            <SidebarTypeList />
          </Suspense>
        </SidebarSection>
        <div className="space-y-4 in-data-[collapsed]:hidden">
          <div className="mx-2 border-t border-sidebar-border" />
          <SidebarSection title="Collections">
            <Suspense fallback={<SidebarCollectionListSkeleton />}>
              <SidebarCollectionList />
            </Suspense>
          </SidebarSection>
          <div className="mx-2 border-t border-sidebar-border" />
          <SidebarSection title="Folders">
            <Suspense fallback={<SidebarFolderListSkeleton />}>
              <SidebarFolderList />
            </Suspense>
          </SidebarSection>
        </div>
      </nav>

      <Suspense fallback={<SidebarUserSkeleton />}>
        <SidebarUser />
      </Suspense>
    </div>
  );
}
