"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "cn";

interface FadeInProps {
  className?: string;
  children: ReactNode;
}

// Server-rendered content starts visible, so it still shows without JavaScript. Only elements
// that are below the screen on load get hidden, then fade in the first time they scroll into view.
export default function FadeIn({ className, children }: FadeInProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || element.dataset.reveal === "visible") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;

    element.dataset.reveal = "hidden";
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.dataset.reveal = "visible";
        observer.disconnect();
      },
      { threshold: 0.12 },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      if (element.dataset.reveal === "hidden") delete element.dataset.reveal;
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        "data-[reveal=hidden]:translate-y-5 data-[reveal=hidden]:opacity-0 data-[reveal=visible]:transition-[opacity,translate] data-[reveal=visible]:duration-600 data-[reveal=visible]:ease-out",
        className,
      )}
    >
      {children}
    </div>
  );
}
