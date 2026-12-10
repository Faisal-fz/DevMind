"use client";

import { AppWindow, Bookmark, FileText, Terminal } from "lucide-react";
import { cn } from "cn";
import { NotionIcon, SlackIcon, VSCodeIcon } from "@/components/homepage/BrandIcons";
import GitHubIcon from "@/components/shared/GitHubIcon";
import { useChaosAnimation } from "@/hooks/use-chaos-animation";

// The offsets scatter the icons until the animation takes over (or for good without it)
const CHAOS_ICONS = [
  { name: "notion", Icon: NotionIcon, offset: "-translate-y-6 -rotate-12" },
  { name: "github", Icon: GitHubIcon, offset: "translate-y-8 rotate-6" },
  { name: "slack", Icon: SlackIcon, offset: "-translate-y-9 rotate-12" },
  { name: "vscode", Icon: VSCodeIcon, offset: "translate-y-4 -rotate-6" },
  { name: "browser", Icon: AppWindow, offset: "translate-y-5 rotate-10" },
  { name: "terminal", Icon: Terminal, offset: "-translate-y-4 -rotate-8" },
  { name: "file", Icon: FileText, offset: "translate-y-9 -rotate-12" },
  { name: "bookmark", Icon: Bookmark, offset: "-translate-y-6 rotate-8" },
] as const;

export default function ChaosIcons() {
  const boxRef = useChaosAnimation();

  return (
    <div
      ref={boxRef}
      className="group/chaos relative grid min-h-72 flex-1 grid-cols-4 grid-rows-2 place-items-center overflow-hidden rounded-2xl border border-dashed border-white/20 bg-sidebar lg:min-h-96"
    >
      {CHAOS_ICONS.map(({ name, Icon, offset }) => (
        <span
          key={name}
          className={cn(
            "flex size-14 items-center justify-center rounded-[0.875rem] border bg-neutral-800 text-neutral-300 shadow-lg group-data-animated/chaos:absolute group-data-animated/chaos:top-0 group-data-animated/chaos:left-0 group-data-animated/chaos:translate-none group-data-animated/chaos:rotate-none group-data-animated/chaos:will-change-transform [&_svg]:size-6.5",
            offset,
          )}
        >
          <Icon />
        </span>
      ))}
    </div>
  );
}
