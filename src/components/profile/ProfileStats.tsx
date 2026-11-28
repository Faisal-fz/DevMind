import { FolderOpen, Layers, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import ProfileSection from "@/components/profile/ProfileSection";
import type { ProfileStats as ProfileStatsData } from "@/lib/db/profile";
import {
  ITEM_TYPE_BG_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeLabel,
  isItemTypeName,
} from "@/lib/constants/item-types";

interface ProfileStatsProps {
  stats: ProfileStatsData;
}

interface TotalCard {
  label: string;
  value: number;
  icon: LucideIcon;
}

export default function ProfileStats({ stats }: ProfileStatsProps) {
  const totals: TotalCard[] = [
    { label: "Total Items", value: stats.items, icon: Layers },
    { label: "Collections", value: stats.collections, icon: FolderOpen },
  ];

  return (
    <ProfileSection title="Usage" description="What you've saved in DevMind">
      <div className="grid grid-cols-2 gap-4">
        {totals.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-lg border bg-background/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm text-muted-foreground">{label}</p>
              <Icon className="size-4 shrink-0 text-muted-foreground" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <h3 className="mt-6 mb-3 text-sm font-medium text-muted-foreground">Items by type</h3>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {stats.itemTypes.map(({ id, name, itemCount }) => {
          if (!isItemTypeName(name)) return null;
          const Icon = ITEM_TYPE_ICONS[name];
          return (
            <li key={id} className="flex items-center gap-3 rounded-lg border bg-background/40 p-3">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-md",
                  ITEM_TYPE_BG_COLORS[name],
                )}
              >
                <Icon className={cn("size-4", ITEM_TYPE_TEXT_COLORS[name])} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm">{getItemTypeLabel(name)}</p>
                <p className="text-sm font-semibold tabular-nums">{itemCount}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </ProfileSection>
  );
}
