import CtaLink from "@/components/homepage/CtaLink";
import FadeIn from "@/components/homepage/FadeIn";
import HomeSection from "@/components/homepage/HomeSection";
import SectionHeading from "@/components/homepage/SectionHeading";
import { GET_STARTED_LINK } from "@/lib/constants/homepage";

export default function CtaSection() {
  return (
    <HomeSection>
      <FadeIn>
        <div className="rounded-3xl border bg-card bg-radial-[ellipse_60%_90%_at_50%_110%] from-prompt/30 to-transparent px-6 py-12 text-center lg:py-20">
          <SectionHeading
            title="Ready to Organize Your Knowledge?"
            description="Your first 50 items are free."
          />
          <CtaLink href={GET_STARTED_LINK.href} className="mt-7">
            Get Started Free
          </CtaLink>
        </div>
      </FadeIn>
    </HomeSection>
  );
}
