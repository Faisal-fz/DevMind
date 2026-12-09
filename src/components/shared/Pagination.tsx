import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";
import { getPageHref, getPageLinks } from "@/lib/pagination";

interface PaginationProps {
  // The list's path without a query string, e.g. /items/snippets
  pathname: string;
  page: number;
  totalPages: number;
}

interface StepLinkProps {
  href: string | null;
  label: string;
  children: React.ReactNode;
}

// Prev/Next: a link when the page exists, otherwise a greyed-out placeholder
function StepLink({ href, label, children }: StepLinkProps) {
  const className = cn(buttonVariants({ variant: "ghost" }), "gap-1");

  if (!href) {
    return (
      <span aria-disabled="true" className={cn(className, "pointer-events-none opacity-50")}>
        {children}
      </span>
    );
  }

  return (
    <Link href={href} aria-label={label} className={className}>
      {children}
    </Link>
  );
}

export default function Pagination({ pathname, page, totalPages }: PaginationProps) {
  if (totalPages <= 1) return null;

  const prevHref = page > 1 ? getPageHref(pathname, page - 1) : null;
  const nextHref = page < totalPages ? getPageHref(pathname, page + 1) : null;

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1 pt-2">
      <StepLink href={prevHref} label="Previous page">
        <ChevronLeft />
        <span className="hidden sm:inline">Prev</span>
      </StepLink>

      <ul className="flex items-center gap-1">
        {getPageLinks(page, totalPages).map((link) =>
          typeof link === "number" ? (
            <li key={link}>
              <Link
                href={getPageHref(pathname, link)}
                aria-current={link === page ? "page" : undefined}
                aria-label={`Page ${link}`}
                className={cn(
                  buttonVariants({ variant: link === page ? "outline" : "ghost", size: "icon" }),
                  link === page && "pointer-events-none",
                )}
              >
                {link}
              </Link>
            </li>
          ) : (
            <li key={link} aria-hidden="true" className="px-1 text-muted-foreground">
              …
            </li>
          ),
        )}
      </ul>

      <StepLink href={nextHref} label="Next page">
        <span className="hidden sm:inline">Next</span>
        <ChevronRight />
      </StepLink>
    </nav>
  );
}
