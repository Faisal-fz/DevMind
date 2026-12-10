import { cn } from "cn";
import { Search } from "lucide-react";
import { LogoMark } from "@/components/homepage/HomeLogo";
import { Kbd } from "@/components/ui/kbd";
import {
  getItemTypeLabel,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  type ItemTypeName,
} from "@/lib/constants/item-types";

const ITEM_TYPES = Object.keys(ITEM_TYPE_ICONS) as ItemTypeName[];

const PREVIEW_ITEMS: readonly { type: ItemTypeName; title: string; detail: string }[] = [
  { type: "snippet", title: "useAuth hook", detail: "TypeScript" },
  { type: "prompt", title: "Code review", detail: "Prompt" },
  { type: "command", title: "Undo last commit", detail: "git" },
  { type: "note", title: "Deploy steps", detail: "Markdown" },
  { type: "image", title: "System diagram", detail: "PNG" },
  { type: "link", title: "Prisma docs", detail: "prisma.io" },
];

function PreviewSidebar() {
  return (
    <div className="border-r bg-sidebar px-2.5 py-3.5">
      <div className="flex items-center gap-2 pb-3.5 font-semibold max-sm:justify-center sm:px-1.5">
        <LogoMark className="size-6 rounded-md" />
        <span className="max-sm:hidden">DevMind</span>
      </div>
      {ITEM_TYPES.map((type, index) => {
        const Icon = ITEM_TYPE_ICONS[type];
        return (
          <div
            key={type}
            className={cn(
              "flex items-center gap-2.5 rounded-md py-1.5 max-sm:justify-center sm:px-2",
              index === 0 && "bg-white/8",
            )}
          >
            <Icon className={cn("size-4 shrink-0", ITEM_TYPE_TEXT_COLORS[type])} />
            <span className="max-sm:hidden">{getItemTypeLabel(type)}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function DashboardPreview() {
  return (
    <div className="grid min-h-96 flex-1 grid-cols-[3.25rem_minmax(0,1fr)] overflow-hidden rounded-2xl border border-white/20 bg-background text-[0.8125rem] shadow-[0_0_80px_-20px] shadow-prompt/35 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <PreviewSidebar />
      <div className="flex flex-col gap-3.5 p-3.5">
        <div className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-muted-foreground">
          <Search className="size-3.5" />
          Search items
          <Kbd className="ml-auto">⌘K</Kbd>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-3">
          {PREVIEW_ITEMS.map(({ type, title, detail }) => {
            const Icon = ITEM_TYPE_ICONS[type];
            return (
              <div
                key={type}
                className={cn(
                  "flex flex-col rounded-lg border border-t-3 border-t-current bg-card p-3",
                  ITEM_TYPE_TEXT_COLORS[type],
                )}
              >
                <Icon className="mb-auto size-4" />
                <p className="mt-2 leading-tight font-medium text-foreground">{title}</p>
                <p className="text-xs text-muted-foreground">{detail}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
