"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

interface SidebarLinkProps extends ComponentProps<typeof Link> {
  href: string;
}

// Sidebar row link, highlighted while its page is open
export default function SidebarLink({ href, className, ...props }: SidebarLinkProps) {
  const isActive = usePathname() === href;

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors duration-150 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        className,
        isActive && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
      )}
      {...props}
    />
  );
}
