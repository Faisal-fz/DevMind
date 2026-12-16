import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";
import LegalSection from "@/components/legal/LegalSection";
import SupportEmail from "@/components/legal/SupportEmail";
import { formatInr } from "@/lib/billing/pricing";
import { BILLING_PLANS } from "@/lib/constants/billing";
import { LEGAL_OPERATOR, PRIVACY_LINK, REFUNDS_LINK } from "@/lib/constants/legal";

export const metadata: Metadata = {
  title: "Terms of Service | DevMind",
  description: "The rules for using DevMind and its Pro subscription.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={`These terms are an agreement between you and ${LEGAL_OPERATOR}, who runs DevMind. By creating an account or using DevMind, you agree to them.`}
    >
      <LegalSection title="Your account">
        <p>
          Give us a working email address and keep your password private. You&apos;re responsible for
          what happens in your account. If you&apos;re under 18, use DevMind only with a parent or
          guardian&apos;s permission.
        </p>
      </LegalSection>

      <LegalSection title="Your content">
        <p>
          Everything you save stays yours. You give us permission to store, process and display it only
          so that we can run DevMind for you. Make sure you have the right to save what you upload, and
          keep your own copy of anything important.
        </p>
      </LegalSection>

      <LegalSection title="What's not allowed">
        <ul>
          <li>Saving or sharing anything illegal, or that infringes someone else&apos;s rights</li>
          <li>Uploading malware</li>
          <li>Trying to reach other people&apos;s accounts or data</li>
          <li>Overloading DevMind or getting around its limits</li>
        </ul>
        <p>We may suspend or close accounts that break these rules.</p>
      </LegalSection>

      <LegalSection title="Free and Pro plans">
        <p>
          The Free plan has limits on items, collections and features. Pro costs{" "}
          {formatInr(BILLING_PLANS.MONTHLY.priceInr)} a month or{" "}
          {formatInr(BILLING_PLANS.YEARLY.priceInr)} a year.
        </p>
        <ul>
          <li>
            Pro <strong>renews automatically</strong> at the end of each month or year until you cancel.
            Payments are handled by Razorpay.
          </li>
          <li>
            You can cancel at any time in Settings. Payments aren&apos;t refunded, as explained in{" "}
            <Link href={REFUNDS_LINK.href}>{REFUNDS_LINK.label}</Link>.
          </li>
          <li>
            If a renewal fails and can&apos;t be collected, your account goes back to the Free plan. Your
            existing content isn&apos;t deleted.
          </li>
          <li>If we change the price, we&apos;ll email you before it applies to your renewal.</li>
        </ul>
      </LegalSection>

      <LegalSection title="AI features">
        <p>
          AI answers can be wrong. Check them before you rely on them, especially code and commands.
          There&apos;s a limit on how many AI requests you can make in an hour.
        </p>
      </LegalSection>

      <LegalSection title="Availability">
        <p>
          We work to keep DevMind running, but it&apos;s provided as it is and we can&apos;t promise that
          it will always be available or free of errors. Features may change. If we ever shut DevMind
          down, we&apos;ll email you in advance so you can save your content.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          As far as the law allows, we aren&apos;t responsible for indirect losses, such as lost profit
          or lost data, and our total responsibility to you is limited to what you paid us in the 12
          months before the claim.
        </p>
      </LegalSection>

      <LegalSection title="Ending your account">
        <p>
          You can delete your account in Settings at any time. This also ends a Pro subscription right
          away, without a refund.
        </p>
      </LegalSection>

      <LegalSection title="Law and changes">
        <p>
          These terms follow the laws of India. We may update them, and we&apos;ll email you before a
          significant change applies. Our <Link href={PRIVACY_LINK.href}>{PRIVACY_LINK.label}</Link>{" "}
          explains how we handle your data. For questions, write to <SupportEmail />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
