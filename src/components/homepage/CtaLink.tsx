import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

interface CtaLinkProps {
  href: string;
  variant?: "default" | "outline";
  className?: string;
  children: ReactNode;
}

// Larger than the app's buttons, for the homepage's main calls to action
export default function CtaLink({ href, variant = "default", className, children }: CtaLinkProps) {
  return (
    <Link href={href} className={cn(buttonVariants({ variant }), "h-11 px-5 text-base", className)}>
      {children}
    </Link>
  );
}
