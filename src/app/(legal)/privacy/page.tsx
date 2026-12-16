import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";
import LegalSection from "@/components/legal/LegalSection";
import SupportEmail from "@/components/legal/SupportEmail";
import { LEGAL_OPERATOR } from "@/lib/constants/legal";

export const metadata: Metadata = {
  title: "Privacy Policy | DevMind",
  description: "What DevMind stores, who processes it and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={`DevMind is run by ${LEGAL_OPERATOR}. This page explains what we store when you use it, why, and who else handles it. We don't sell your data or show ads.`}
    >
      <LegalSection title="What we store">
        <ul>
          <li>
            <strong>Your account:</strong> your name, email address and a hashed version of your
            password. If you sign in with GitHub, we also store your GitHub account ID, profile
            picture and the access token GitHub gives us.
          </li>
          <li>
            <strong>Your content:</strong> the items, tags, collections, folders, files and images you
            save, and your editor settings.
          </li>
          <li>
            <strong>Your subscription:</strong> your plan, its status, the date it&apos;s paid until and
            a Razorpay subscription ID. We never see or store your full card number, CVV or UPI PIN.
          </li>
          <li>
            <strong>Security data:</strong> your IP address and a hashed version of your email address,
            kept for a short time to limit repeated sign-in and sign-up attempts. Our hosting provider
            also keeps request logs, which include IP addresses.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="How we use it">
        <p>
          We use this data to run DevMind: to sign you in, show you your content, take payments, send
          account emails such as verification and password reset links, and prevent abuse. We don&apos;t
          use your content for anything else.
        </p>
      </LegalSection>

      <LegalSection title="AI features">
        <p>
          When you use an AI feature, such as Suggest Tags or Explain, the text of that item is sent to
          OpenAI to write the answer. That can include its title, description, content, tags, link and
          file name, but not the contents of uploaded files or images. Nothing is sent unless you press
          an AI button, so avoid using them on items that hold passwords or keys.
        </p>
      </LegalSection>

      <LegalSection title="Who processes your data">
        <p>These companies handle data for us, and some of them store it outside India:</p>
        <ul>
          <li>Vercel: hosting</li>
          <li>Neon: the database with your account and content</li>
          <li>Cloudflare: uploaded files and images</li>
          <li>Upstash: limits on repeated requests</li>
          <li>Resend: account emails</li>
          <li>Razorpay: payments, including your name, email address and payment details</li>
          <li>OpenAI: AI features</li>
          <li>GitHub: sign-in, if you choose it</li>
        </ul>
        <p>We may also share data if the law requires it.</p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We only set the cookies needed to sign you in and keep you signed in. We don&apos;t use
          advertising or analytics cookies. Razorpay may set its own cookies when you pay.
        </p>
      </LegalSection>

      <LegalSection title="Keeping and deleting your data">
        <p>
          We keep your data for as long as you have an account. You can delete single items at any time,
          or your whole account in Settings. Deleting your account removes your content and uploaded
          files. Copies can remain in backups and logs for a limited time, and Razorpay keeps payment
          records as the law requires.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          You can ask us for a copy of your data, or to correct or delete it, by writing to{" "}
          <SupportEmail />.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          If we change this policy, we&apos;ll update the date at the top. We&apos;ll email you before
          any change that significantly affects how we use your data.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
