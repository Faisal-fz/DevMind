import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";

interface NativeSelectProps extends Omit<ComponentProps<"select">, "className" | "onChange"> {
  value: string;
  onChange: (value: string) => void;
}

// A browser <select> styled like the other form fields; pass the <option>s as children
export default function NativeSelect({ onChange, children, ...props }: NativeSelectProps) {
  return (
    <div className="relative">
      <select
        {...props}
        className="h-8 w-full min-w-0 appearance-none rounded-lg border border-input bg-transparent py-1 pr-8 pl-2.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 [&>option]:bg-popover"
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
    </div>
  );
}
