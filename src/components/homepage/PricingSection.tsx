import FadeIn from "@/components/homepage/FadeIn";
import HomeSection from "@/components/homepage/HomeSection";
import PricingCards from "@/components/homepage/PricingCards";
import SectionHeading from "@/components/homepage/SectionHeading";

export default function PricingSection() {
  return (
    <HomeSection id="pricing">
      <FadeIn>
        <SectionHeading title="Start free, upgrade when you run out of room" />
      </FadeIn>
      <PricingCards />
    </HomeSection>
  );
}
