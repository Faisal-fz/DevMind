import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import ChaosIcons from "@/components/homepage/ChaosIcons";
import CtaLink from "@/components/homepage/CtaLink";
import DashboardPreview from "@/components/homepage/DashboardPreview";
import HomeContainer from "@/components/homepage/HomeContainer";
import { FEATURES_LINK, GET_STARTED_LINK } from "@/lib/constants/homepage";

interface HeroPanelProps {
  label: string;
  children: ReactNode;
}

function HeroPanel({ label, children }: HeroPanelProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="text-center text-[0.9375rem] text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

export default function HeroSection() {
  return (
    <section className="pt-28 pb-8 lg:pt-32 lg:pb-12">
      <HomeContainer>
        <div className="mx-auto max-w-200 text-center">
          <h1 className="text-[clamp(2.375rem,6vw,4rem)] leading-[1.05] font-bold tracking-tighter text-balance">
            Stop Losing Your{" "}
            <span className="bg-linear-95 from-snippet via-prompt to-image bg-clip-text text-transparent">
              Developer Knowledge
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-148 text-lg text-pretty text-muted-foreground">
            Your snippets are in gists, your prompts in old chats, your commands in bash history.
            DevMind keeps all of it in one place you can search.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <CtaLink href={GET_STARTED_LINK.href}>Get Started Free</CtaLink>
            <CtaLink href={FEATURES_LINK.href} variant="outline">
              See Features
            </CtaLink>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="mt-12 grid gap-7 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.45fr)] lg:gap-6"
        >
          <HeroPanel label="Your knowledge today...">
            <ChaosIcons />
          </HeroPanel>
          <div className="place-self-center max-lg:rotate-90 lg:mt-9">
            <div className="flex size-14 animate-glow-pulse items-center justify-center rounded-full bg-linear-135 from-snippet to-prompt text-white motion-reduce:animate-none">
              <ArrowRight className="size-6" />
            </div>
          </div>
          <HeroPanel label="...with DevMind">
            <DashboardPreview />
          </HeroPanel>
        </div>
      </HomeContainer>
    </section>
  );
}
