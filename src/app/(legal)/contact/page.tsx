import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";
import LegalSection from "@/components/legal/LegalSection";
import SupportEmail from "@/components/legal/SupportEmail";
import { LEGAL_OPERATOR, REFUNDS_LINK } from "@/lib/constants/legal";

export const metadata: Metadata = {
  title: "Contact | DevMind",
  description: "How to get help with DevMind.",
};

export default function ContactPage() {
  return (
    <LegalPage
      title="Contact"
      intro={`DevMind is run by ${LEGAL_OPERATOR}. For help, questions or feedback, send us an email.`}
      showUpdated={false}
    >
      <LegalSection title="Email">
        <p>
          <SupportEmail />
        </p>
      </LegalSection>

      <LegalSection title="Questions about a payment">
        <p>
          Include the email address of your DevMind account and the payment ID from Razorpay&apos;s
          receipt. Never send us your password, card number or OTP. To cancel Pro, see{" "}
          <Link href={REFUNDS_LINK.href}>{REFUNDS_LINK.label}</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
