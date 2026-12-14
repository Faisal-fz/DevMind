import { cn } from "cn";
import ProfileSection from "@/components/profile/ProfileSection";
import { FREE_LIMITS } from "@/lib/constants/billing";

interface UsageMeterProps {
  hasPro: boolean;
  items: number;
  collections: number;
}

interface MeterRow {
  label: string;
  // Plural noun after the count, e.g. "32 / 50 items"
  unit: string;
  used: number;
  limit: number;
}

const BAR_CLASS =
  "block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-webkit-progress-bar]:bg-muted";

function Meter({ label, unit, used, limit }: MeterRow) {
  const atLimit = used >= limit;
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span>{label}</span>
        <span className={cn("tabular-nums", atLimit ? "text-destructive" : "text-muted-foreground")}>
          {used} / {limit} {unit}
        </span>
      </div>
      <progress
        value={Math.min(used, limit)}
        max={limit}
        aria-label={`${label} used`}
        className={cn(
          BAR_CLASS,
          atLimit
            ? "[&::-moz-progress-bar]:bg-destructive [&::-webkit-progress-value]:bg-destructive"
            : "[&::-moz-progress-bar]:bg-primary [&::-webkit-progress-value]:bg-primary",
        )}
      />
    </div>
  );
}

// Free-plan usage against FREE_LIMITS; Pro users see "Unlimited" instead
export default function UsageMeter({ hasPro, items, collections }: UsageMeterProps) {
  return (
    <ProfileSection
      title="Plan usage"
      description={hasPro ? "You're on Pro" : "What the free plan includes"}
    >
      {hasPro ? (
        <dl className="grid grid-cols-2 gap-4 text-sm">
          {["Items", "Collections"].map((label) => (
            <div key={label} className="rounded-lg border bg-background/40 p-4">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-semibold">Unlimited</dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className="space-y-4">
          <Meter label="Items" unit="items" used={items} limit={FREE_LIMITS.items} />
          <Meter
            label="Collections"
            unit="collections"
            used={collections}
            limit={FREE_LIMITS.collections}
          />
        </div>
      )}
    </ProfileSection>
  );
}
