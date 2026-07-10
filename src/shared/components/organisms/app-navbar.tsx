"use client";

import Link from "next/link";
import { Menu } from "lucide-react";
import dynamic from "next/dynamic";

import { CommunityHeader } from "@/features/communities/presentation";
import { JoinCommunityNavButton } from "@/features/communities/presentation/components/join-community-nav-button";
import { NotificationDropdown } from "@/shared/components/layout/notification-dropdown";
import { ThemeToggle } from "@/shared/components/layout/theme-toggle";
import { UserMenu } from "@/shared/components/layout/user-menu";
import { AppNavList } from "@/shared/components/organisms/app-sidebar";
import { authNavItems, publicNavItems } from "@/shared/config/navigation";
import { siteConfig } from "@/shared/config/site";
import { Button } from "@/shared/components/atoms";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/components/ui/sheet";
import { SidebarTrigger } from "@/shared/components/ui/sidebar";
import { cn } from "@/shared/lib/utils";

const CommandSearch = dynamic(
  () => import("@/shared/components/layout/command-search").then((mod) => mod.CommandSearch),
  { ssr: false },
);

type PublicNavbarProps = {
  className?: string;
};

export function PublicNavbar({ className }: PublicNavbarProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b border-border bg-card",
        className,
      )}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-[1400px] items-center justify-between gap-4 px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span
            className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted text-base"
            aria-hidden
          >
            🏠
          </span>
          <span className="text-body-lg font-bold tracking-tight text-foreground">{siteConfig.name}</span>
        </Link>

        <nav className="hidden flex-1 items-center justify-center gap-8 md:flex" aria-label="Marketing">
          {publicNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-body-sm font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              {item.title}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href={authNavItems[0].href} className="hidden sm:block">
            <Button variant="ghost" size="sm">
              {authNavItems[0].title}
            </Button>
          </Link>
          <Link href={authNavItems[1].href}>
            <Button size="sm">{authNavItems[1].title}</Button>
          </Link>

          <Sheet>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" className="md:hidden size-9" aria-label="Open menu">
                  <Menu className="size-5" />
                </Button>
              }
            />
            <SheetContent side="right" className="w-72">
              <SheetHeader className="border-b border-border pb-4">
                <SheetTitle className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted text-sm">
                    🏠
                  </span>
                  <span>{siteConfig.name}</span>
                </SheetTitle>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-4">
                {publicNavItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="text-body-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                  >
                    {item.title}
                  </Link>
                ))}
                <div className="flex flex-col gap-2 border-t border-border pt-4">
                  <Link href={authNavItems[0].href} className="w-full">
                    <Button variant="outline" className="w-full">
                      {authNavItems[0].title}
                    </Button>
                  </Link>
                  <Link href={authNavItems[1].href} className="w-full">
                    <Button className="w-full">{authNavItems[1].title}</Button>
                  </Link>
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

type AppNavbarProps = {
  className?: string;
};

export function AppNavbar({ className }: AppNavbarProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-40 flex h-[72px] shrink-0 items-center gap-4 border-b border-border bg-card px-4 lg:px-8",
        className,
      )}
    >
      <SidebarTrigger className="-ml-1 size-10 rounded-lg border border-transparent hover:border-border hover:bg-muted" />

      <div className="hidden flex-1 md:block">
        <CommandSearch />
      </div>

      <div className="ml-auto flex items-center gap-1">
        <JoinCommunityNavButton />
        <div className="hidden lg:block">
          <CommunityHeader />
        </div>
        <ThemeToggle />
        <NotificationDropdown />
        <UserMenu />
      </div>

      <Sheet>
        <SheetTrigger
          render={
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation">
              <Menu className="size-5" />
            </Button>
          }
        />
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="border-b border-border p-4">
            <SheetTitle className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted text-sm">
                🏠
              </span>
              <span>{siteConfig.name}</span>
            </SheetTitle>
          </SheetHeader>
          <AppNavList className="p-4" />
        </SheetContent>
      </Sheet>
    </header>
  );
}
