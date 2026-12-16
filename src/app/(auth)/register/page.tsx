import type { Metadata } from "next";
import Link from "next/link";
import AuthCard from "@/components/auth/AuthCard";
import RegisterForm from "@/components/auth/RegisterForm";
import { PRIVACY_LINK, TERMS_LINK } from "@/lib/constants/legal";

export const metadata: Metadata = {
  title: "Register | DevMind",
};

export default function RegisterPage() {
  return (
    <AuthCard
      title="Create an account"
      description="Start organizing your developer knowledge"
      footer={
        <>
          Already have an account?{" "}
          <Link href="/sign-in" className="font-medium text-foreground hover:underline">
            Sign in
          </Link>
          <span className="mt-4 block text-xs">
            By creating an account, you agree to our{" "}
            <Link href={TERMS_LINK.href} className="underline underline-offset-4 hover:text-foreground">
              {TERMS_LINK.label}
            </Link>{" "}
            and{" "}
            <Link href={PRIVACY_LINK.href} className="underline underline-offset-4 hover:text-foreground">
              {PRIVACY_LINK.label}
            </Link>
            .
          </span>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
