import { Sparkles } from "lucide-react";
import AiEditorPreview from "@/components/homepage/AiEditorPreview";
import Checklist from "@/components/homepage/Checklist";
import FadeIn from "@/components/homepage/FadeIn";
import HomeSection from "@/components/homepage/HomeSection";
import SectionHeading from "@/components/homepage/SectionHeading";
import { Badge } from "@/components/ui/badge";

const AI_FEATURES = [
  { title: "Auto-tagging", description: "Suggests tags from what the item contains" },
  { title: "Summaries", description: "Boils long notes down to a few lines" },
  { title: "Explain This Code", description: "Describes a snippet in plain English" },
  { title: "Prompt optimizer", description: "Rewrites a prompt to get better answers" },
] as const;

export default function AiSection() {
  return (
    <HomeSection
      id="ai"
      className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16"
    >
      <FadeIn>
        <Badge
          variant="outline"
          className="mb-5 h-7 gap-1.5 border-prompt/40 bg-prompt/15 px-3 text-[0.8125rem] text-violet-300"
        >
          <Sparkles />
          Pro Feature
        </Badge>
        <SectionHeading
          align="left"
          title="Let AI do the filing"
          description="Paste something in and DevMind suggests tags and a summary. You choose what to keep."
        />
        <Checklist items={AI_FEATURES} className="mt-7" />
      </FadeIn>
      <FadeIn className="min-w-0">
        <AiEditorPreview />
      </FadeIn>
    </HomeSection>
  );
}
