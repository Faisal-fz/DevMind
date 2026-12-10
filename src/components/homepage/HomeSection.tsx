import type { ReactNode } from "react";
import HomeContainer from "@/components/homepage/HomeContainer";

interface HomeSectionProps {
  id?: string;
  className?: string;
  children: ReactNode;
}

export default function HomeSection({ id, className, children }: HomeSectionProps) {
  // The scroll margin keeps the heading clear of the fixed nav
  return (
    <section id={id} className="scroll-mt-16 py-10 lg:py-16">
      <HomeContainer className={className}>{children}</HomeContainer>
    </section>
  );
}
