import type { Metadata } from "next";
import AiSection from "@/components/homepage/AiSection";
import CtaSection from "@/components/homepage/CtaSection";
import FeaturesSection from "@/components/homepage/FeaturesSection";
import HeroSection from "@/components/homepage/HeroSection";
import HomeFooter from "@/components/homepage/HomeFooter";
import HomeNav from "@/components/homepage/HomeNav";
import PricingSection from "@/components/homepage/PricingSection";

export const metadata: Metadata = {
  title: "DevMind | Stop Losing Your Developer Knowledge",
  description:
    "One fast, searchable hub for your code snippets, AI prompts, commands, notes, files, images and links.",
};

export default function HomePage() {
  return (
    <>
      <HomeNav />
      <main>
        <HeroSection />
        <FeaturesSection />
        <AiSection />
        <PricingSection />
        <CtaSection />
      </main>
      <HomeFooter />
    </>
  );
}
