"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { cn } from "cn";
import HomeContainer from "@/components/homepage/HomeContainer";
import HomeLogo from "@/components/homepage/HomeLogo";
import { buttonVariants } from "@/components/ui/button";
import {
  FEATURES_LINK,
  GET_STARTED_LINK,
  PRICING_LINK,
  SIGN_IN_LINK,
} from "@/lib/constants/homepage";

const SCROLLED_AFTER = 10; // px

function subscribeToScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}

export default function HomeNav() {
  const isScrolled = useSyncExternalStore(
    subscribeToScroll,
    () => window.scrollY > SCROLLED_AFTER,
    () => false,
  );

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 border-b backdrop-blur-md transition-colors duration-200",
        isScrolled ? "bg-background/90" : "border-transparent bg-background/35",
      )}
    >
      <HomeContainer className="flex h-16 items-center gap-3 sm:gap-8">
        <HomeLogo />
        <nav aria-label="Main" className="hidden gap-6 text-[0.9375rem] sm:flex">
          {[FEATURES_LINK, PRICING_LINK].map(({ label, href }) => (
            <Link
              key={href}
              href={href}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex gap-1 sm:gap-2">
          <Link
            href={SIGN_IN_LINK.href}
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "max-[22.5rem]:hidden")}
          >
            {SIGN_IN_LINK.label}
          </Link>
          <Link href={GET_STARTED_LINK.href} className={buttonVariants({ size: "lg" })}>
            {GET_STARTED_LINK.label}
          </Link>
        </div>
      </HomeContainer>
    </header>
  );
}
