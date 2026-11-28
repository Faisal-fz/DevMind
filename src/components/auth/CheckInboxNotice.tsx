import { MailCheck } from "lucide-react";
import ResendVerificationButton from "@/components/auth/ResendVerificationButton";

interface CheckInboxNoticeProps {
  email: string;
}

// The email is sent after the response, so this always says it's on its way
export default function CheckInboxNotice({ email }: CheckInboxNoticeProps) {
  return (
    <div className="space-y-4 text-center">
      <MailCheck className="mx-auto size-10 text-emerald-400" aria-hidden="true" />
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold">Check your inbox</h2>
        <p className="text-sm text-muted-foreground">
          We sent a verification link to{" "}
          <span className="font-medium text-foreground">{email}</span>. Click it to activate your
          account, then sign in.
        </p>
      </div>
      <ResendVerificationButton email={email} startInCooldown />
    </div>
  );
}
