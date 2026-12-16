import Link from "next/link";
import { LogoMark } from "@/components/homepage/HomeLogo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-12">
      <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold">
        <LogoMark className="size-9" />
        DevMind
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
