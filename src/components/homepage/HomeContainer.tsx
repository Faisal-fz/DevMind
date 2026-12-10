import type { ComponentProps } from "react";
import { cn } from "cn";

export default function HomeContainer({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-300 px-5", className)} {...props} />;
}
