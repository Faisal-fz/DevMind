import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";
import LegalSection from "@/components/legal/LegalSection";
import SupportEmail from "@/components/legal/SupportEmail";

export const metadata: Metadata = {
  title: "Cancellation and Refunds | DevMind",
  description: "How to cancel DevMind Pro and what happens to your payment.",
};

export default function RefundsPage() {
  return (
    <LegalPage
      title="Cancellation and Refunds"
      intro="You can cancel DevMind Pro at any time. Payments aren't refunded, but you keep Pro until the end of the period you paid for."
    >
      <LegalSection title="How to cancel">
        <p>
          Sign in, open <strong>Settings</strong> and choose <strong>Cancel subscription</strong> in the
          Billing section. You won&apos;t be charged again.
        </p>
      </LegalSection>

      <LegalSection title="What happens next">
        <ul>
          <li>
            You keep Pro until the end of the month or year you paid for. Settings shows the exact date.
          </li>
          <li>
            If your last payment failed, the subscription ends right away, since there&apos;s no paid
            time left to use.
          </li>
          <li>Your account then moves to the Free plan. Your existing content isn&apos;t deleted.</li>
          <li>
            Deleting your account ends Pro right away, and the time left on it isn&apos;t refunded.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="Refunds">
        <p>
          We don&apos;t refund monthly or yearly payments, including for time you didn&apos;t use. You can
          try DevMind on the Free plan before you pay.
        </p>
        <p>
          If you were charged by mistake, for example twice for the same period, write to{" "}
          <SupportEmail /> with your account email and the payment ID. We&apos;ll return the extra charge
          to your original payment method. This policy doesn&apos;t limit any refund the law entitles you
          to.
        </p>
      </LegalSection>

      <LegalSection title="Delivery">
        <p>
          DevMind is an online service, so nothing is shipped. Pro is usually switched on within a few
          minutes of your payment. If it isn&apos;t, write to us and we&apos;ll fix it.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
