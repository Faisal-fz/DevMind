import { cn } from "cn";

interface SectionHeadingProps {
  title: string;
  description?: string;
  align?: "center" | "left";
}

export default function SectionHeading({
  title,
  description,
  align = "center",
}: SectionHeadingProps) {
  return (
    <div className={cn(align === "center" && "mx-auto max-w-2xl text-center")}>
      <h2 className="text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-[2.5rem]">
        {title}
      </h2>
      {description && (
        <p className="mt-3 text-[1.0625rem] text-pretty text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
