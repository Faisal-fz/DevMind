import { cacheLife } from "next/cache";
import Link from "next/link";
import HomeContainer from "@/components/homepage/HomeContainer";
import HomeLogo from "@/components/homepage/HomeLogo";
import {
  AI_LINK,
  FEATURES_LINK,
  GET_STARTED_LINK,
  PRICING_LINK,
  SIGN_IN_LINK,
} from "@/lib/constants/homepage";
import { CONTACT_LINK, PRIVACY_LINK, REFUNDS_LINK, TERMS_LINK } from "@/lib/constants/legal";

const FOOTER_COLUMNS = [
  { title: "Product", links: [FEATURES_LINK, AI_LINK, PRICING_LINK] },
  { title: "Account", links: [SIGN_IN_LINK, GET_STARTED_LINK] },
  { title: "Legal", links: [PRIVACY_LINK, TERMS_LINK, REFUNDS_LINK, CONTACT_LINK] },
] as const;

// Cached because Cache Components doesn't allow reading the date while prerendering
async function getCurrentYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getUTCFullYear();
}

export default async function HomeFooter() {
  const year = await getCurrentYear();

  return (
    <footer className="mt-16 border-t bg-sidebar pt-12 pb-8 lg:mt-28">
      <HomeContainer>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-[2fr_1fr_1fr_1.5fr]">
          <div className="max-sm:col-span-full">
            <HomeLogo />
            <p className="mt-3 max-w-72 text-[0.9375rem] text-muted-foreground">
              One hub for everything you know as a developer.
            </p>
          </div>
          {FOOTER_COLUMNS.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h3 className="mb-2 text-sm font-semibold">{title}</h3>
              {links.map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  className="block w-fit py-1 text-[0.9375rem] text-muted-foreground transition-colors hover:text-foreground"
                >
                  {label}
                </Link>
              ))}
            </nav>
          ))}
        </div>
        <p className="mt-10 border-t pt-6 text-sm text-muted-foreground">
          © {year} DevMind. All rights reserved.
        </p>
      </HomeContainer>
    </footer>
  );
}
