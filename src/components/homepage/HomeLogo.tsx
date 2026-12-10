import Link from "next/link";
import { cn } from "cn";
import { Layers } from "lucide-react";

interface LogoMarkProps {
  className?: string;
}

export function LogoMark({ className }: LogoMarkProps) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground",
        className,
      )}
    >
      <Layers className="size-1/2" />
    </span>
  );
}

export default function HomeLogo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 text-[1.0625rem] font-semibold">
      <LogoMark />
      DevMind
    </Link>
  );
}
