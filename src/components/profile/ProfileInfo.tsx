import { CalendarDays, Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import UserAvatar from "@/components/shared/UserAvatar";
import type { UserProfile } from "@/lib/db/profile";

interface ProfileInfoProps {
  profile: UserProfile;
}

const JOINED_FORMAT = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });

export default function ProfileInfo({ profile }: ProfileInfoProps) {
  const { name, email, image, createdAt, hasPassword } = profile;

  return (
    <section className="flex flex-col items-center gap-5 rounded-xl border bg-card p-6 text-center sm:flex-row sm:text-left">
      <UserAvatar
        name={name}
        email={email}
        image={image}
        className="size-20"
        fallbackClassName="text-2xl"
      />
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          <h2 className="truncate text-xl font-semibold">{name ?? email}</h2>
          <Badge variant="outline">{hasPassword ? "Email" : "GitHub"}</Badge>
        </div>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
          <Mail className="size-4 shrink-0" />
          <span className="truncate">{email}</span>
        </p>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
          <CalendarDays className="size-4 shrink-0" />
          Joined {JOINED_FORMAT.format(createdAt)}
        </p>
      </div>
    </section>
  );
}
