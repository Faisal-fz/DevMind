import { SUPPORT_EMAIL } from "@/lib/constants/legal";

export default function SupportEmail() {
  return (
    <a href={`mailto:${SUPPORT_EMAIL}`} className="break-words">
      {SUPPORT_EMAIL}
    </a>
  );
}
