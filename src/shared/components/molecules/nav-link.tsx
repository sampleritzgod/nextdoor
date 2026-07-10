import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

type NavLinkProps = {
  href: string;
  active?: boolean;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  external?: boolean;
  onPrefetch?: () => void;
};

export function NavLink({
  href,
  active,
  icon,
  children,
  className,
  external,
  onPrefetch,
}: NavLinkProps) {
  const classes = cn(
    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-body-sm font-medium transition-colors",
    active
      ? "bg-sidebar-accent text-sidebar-accent-foreground"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
    className,
  );

  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={classes}
        aria-current={active ? "page" : undefined}
      >
        {icon}
        {children}
      </a>
    );
  }

  return (
    <Link
      href={href}
      className={classes}
      aria-current={active ? "page" : undefined}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
    >
      {icon}
      {children}
    </Link>
  );
}
