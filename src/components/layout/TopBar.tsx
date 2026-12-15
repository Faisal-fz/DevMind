import SidebarToggle from "@/components/layout/SidebarToggle";
import UpgradeButton from "@/components/billing/UpgradeButton";
import NewCollectionDialog from "@/components/collections/NewCollectionDialog";
import NewItemButton from "@/components/items/NewItemButton";
import GlobalSearch from "@/components/search/GlobalSearch";

export default function TopBar() {
  return (
    <header className="flex h-16 shrink-0 items-center gap-4 border-b border-border px-4 md:px-6">
      <div className="flex flex-1 items-center">
        <SidebarToggle />
      </div>
      <GlobalSearch />
      <div className="flex flex-1 items-center justify-end gap-2">
        <UpgradeButton />
        <NewCollectionDialog />
        <NewItemButton />
      </div>
    </header>
  );
}
