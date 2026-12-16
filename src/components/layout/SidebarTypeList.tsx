import { File } from "lucide-react";
import { connection } from "next/server";
import { cn } from "cn";
import SidebarLink from "@/components/layout/SidebarLink";
import { Badge } from "@/components/ui/badge";
import { getSystemItemTypes } from "@/lib/db/items";
import {
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeHref,
  getItemTypeLabel,
  isItemTypeName,
  isProItemType,
} from "@/lib/constants/item-types";
import { getUserId } from "@/lib/session";

export default async function SidebarTypeList() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
  if (!userId) return null;

  const itemTypes = await getSystemItemTypes(userId);

  return (
    <ul className="space-y-0.5">
      {itemTypes.map((type) => {
        const Icon = isItemTypeName(type.name) ? ITEM_TYPE_ICONS[type.name] : File;
        const colorClass = isItemTypeName(type.name) ? ITEM_TYPE_TEXT_COLORS[type.name] : "";
        const label = getItemTypeLabel(type.name);

        return (
          <li key={type.id}>
            <SidebarLink
              href={getItemTypeHref(type.name)}
              title={label}
              className="in-data-[collapsed]:justify-center in-data-[collapsed]:py-2"
            >
              <Icon className={cn("size-4 shrink-0", colorClass)} />
              <span className="flex-1 truncate in-data-[collapsed]:hidden">{label}</span>
              {isProItemType(type.name) && (
                <Badge
                  variant="outline"
                  className="h-4 px-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground in-data-[collapsed]:hidden"
                >
                  PRO
                </Badge>
              )}
              <span className="text-xs text-muted-foreground tabular-nums in-data-[collapsed]:hidden">
                {type.itemCount}
              </span>
            </SidebarLink>
          </li>
        );
      })}
    </ul>
  );
}
