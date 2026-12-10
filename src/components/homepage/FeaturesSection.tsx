import { cn } from "cn";
import { FileText, Folder, Search, type LucideIcon } from "lucide-react";
import FadeIn from "@/components/homepage/FadeIn";
import HomeSection from "@/components/homepage/HomeSection";
import SectionHeading from "@/components/homepage/SectionHeading";
import {
  ITEM_TYPE_BG_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  type ItemTypeName,
} from "@/lib/constants/item-types";

interface Feature {
  title: string;
  description: string;
  icon: LucideIcon;
  // The item type whose color the card uses
  accent: ItemTypeName;
}

const FEATURES: readonly Feature[] = [
  {
    title: "Code Snippets",
    description:
      "Save the functions you keep rewriting, with syntax highlighting and one-click copy.",
    icon: ITEM_TYPE_ICONS.snippet,
    accent: "snippet",
  },
  {
    title: "AI Prompts",
    description: "Keep the prompts that worked, so you don't have to dig through old chats for them.",
    icon: ITEM_TYPE_ICONS.prompt,
    accent: "prompt",
  },
  {
    title: "Instant Search",
    description: "Press ⌘K or Ctrl K, start typing, and open what you find.",
    icon: Search,
    accent: "link",
  },
  {
    title: "Commands",
    description: "The git, Docker and deploy commands you look up every time, ready to paste.",
    icon: ITEM_TYPE_ICONS.command,
    accent: "command",
  },
  {
    title: "Files & Docs",
    description: "Upload context files, templates and screenshots, and sort them into folders.",
    icon: FileText,
    accent: "file",
  },
  {
    title: "Collections",
    description: "Group items of any type by project or topic. One item can be in several.",
    icon: Folder,
    accent: "note",
  },
];

function FeatureCard({ title, description, icon: Icon, accent }: Feature) {
  return (
    <article
      className={cn(
        "h-full rounded-2xl border bg-card p-6 transition-colors hover:border-current/55",
        ITEM_TYPE_TEXT_COLORS[accent],
      )}
    >
      <span
        className={cn(
          "flex size-11 items-center justify-center rounded-[0.625rem]",
          ITEM_TYPE_BG_COLORS[accent],
        )}
      >
        <Icon className="size-5" />
      </span>
      <h3 className="mt-5 text-lg font-semibold text-foreground">{title}</h3>
      <p className="mt-2 text-[0.9375rem] text-pretty text-muted-foreground">{description}</p>
    </article>
  );
}

export default function FeaturesSection() {
  return (
    <HomeSection id="features">
      <FadeIn>
        <SectionHeading
          title="A home for everything you reuse"
          description="Each kind of knowledge gets its own type and color."
        />
      </FadeIn>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => (
          <FadeIn key={feature.title}>
            <FeatureCard {...feature} />
          </FadeIn>
        ))}
      </div>
    </HomeSection>
  );
}
