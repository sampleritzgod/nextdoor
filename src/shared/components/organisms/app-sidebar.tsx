"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserPlus } from "lucide-react";
import { memo } from "react";

import { useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { COMMUNITY_ROUTES } from "@/features/communities/domain/constants";
import { NavLink } from "@/shared/components/molecules/nav-link";
import { mainNavItems, userNavItems } from "@/shared/config/navigation";
import { useRoutePrefetch } from "@/shared/hooks/use-route-prefetch";
import { siteConfig } from "@/shared/config/site";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/shared/components/ui/sidebar";
import { cn } from "@/shared/lib/utils";

const navGroups = [
  {
    label: "Overview",
    items: mainNavItems.filter((item) => ["/feed", "/community"].includes(item.href)),
  },
  {
    label: "Community",
    items: mainNavItems.filter((item) =>
      ["/marketplace", "/lost-found", "/events", "/alerts", "/jobs", "/services", "/directory", "/chat"].includes(
        item.href,
      ),
    ),
  },
] as const;

export const AppSidebar = memo(function AppSidebar() {
  const pathname = usePathname();
  const profile = useProfile();
  const { prefetch } = useRoutePrefetch();

  return (
    <Sidebar collapsible="offcanvas" variant="sidebar" className="border-r border-sidebar-border bg-sidebar">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/feed" />} className="h-auto px-0 hover:bg-transparent">
              <span className="flex size-10 items-center justify-center rounded-lg border border-border bg-muted text-lg">
                🏠
              </span>
              <div className="flex flex-col gap-0.5 leading-none">
                <span className="text-base font-bold text-sidebar-foreground">{siteConfig.name}</span>
                <span className="text-xs font-medium text-muted-foreground">Community workspace</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-3 py-4">
        {navGroups.map((group) => (
          <SidebarGroup key={group.label} className="p-0">
            <SidebarGroupLabel className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    pathname === item.href ||
                    (item.href !== "/feed" && pathname.startsWith(item.href));
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        isActive={isActive}
                        tooltip={item.title}
                        render={<Link href={item.href} onMouseEnter={() => prefetch(item.href)} />}
                        className={cn(
                          "h-10 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
                          isActive && "bg-sidebar-accent font-semibold text-sidebar-foreground",
                        )}
                      >
                        <Icon className={cn("size-4", isActive ? "text-primary" : "text-muted-foreground")} />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border px-3 py-4">
        <SidebarMenu className="gap-0.5">
          {!profile?.communityId ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                tooltip="Join Community"
                render={<Link href={COMMUNITY_ROUTES.SEARCH} />}
                className="h-10 rounded-lg bg-primary/10 px-3 text-sm font-semibold text-primary hover:bg-primary/15"
              >
                <UserPlus className="size-4" />
                <span>Join Community</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ) : null}
          {userNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname.startsWith(item.href);
            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  isActive={isActive}
                  tooltip={item.title}
                  render={<Link href={item.href} />}
                  className={cn(
                    "h-10 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground",
                    isActive && "bg-sidebar-accent font-semibold text-sidebar-foreground",
                  )}
                >
                  <Icon className={cn("size-4", isActive ? "text-primary" : "text-muted-foreground")} />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
});

/** Standalone nav list for mobile sheets or compact layouts */
export function AppNavList({ className }: { className?: string }) {
  const pathname = usePathname();
  const { prefetch } = useRoutePrefetch();

  return (
    <nav className={className} aria-label="Main navigation">
      <ul className="flex flex-col gap-1">
        {[...mainNavItems, ...userNavItems].map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <NavLink
                href={item.href}
                active={pathname.startsWith(item.href)}
                icon={<Icon className="size-4" />}
                onPrefetch={() => prefetch(item.href)}
              >
                {item.title}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
