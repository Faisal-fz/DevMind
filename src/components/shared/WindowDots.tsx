import { cn } from "cn";

interface WindowDotsProps {
  className?: string;
}

// The macOS-style window buttons in code editor headers, decoration only
export default function WindowDots({ className }: WindowDotsProps) {
  return (
    <div className={cn("flex items-center gap-1.5", className)} aria-hidden="true">
      <span className="size-3 rounded-full bg-[#ff5f57]" />
      <span className="size-3 rounded-full bg-[#febc2e]" />
      <span className="size-3 rounded-full bg-[#28c840]" />
    </div>
  );
}
