"use client";

import Link from "next/link";
import { ChevronDown, LogOut, Settings, User } from "lucide-react";
import { memo } from "react";

import { useAuth, useProfile } from "@/features/auth/presentation/providers/auth-provider";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export const UserMenu = memo(function UserMenu() {
  const { signOut } = useAuth();
  const profile = useProfile();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-10 gap-2 rounded-lg border border-transparent px-2 hover:border-border hover:bg-muted"
          >
            <Avatar className="size-8 border border-border">
              <AvatarFallback className="bg-muted text-xs font-semibold text-primary">
                {initials(profile?.displayName ?? "HC")}
              </AvatarFallback>
            </Avatar>
            <div className="hidden text-left lg:block">
              <p className="max-w-[120px] truncate text-sm font-semibold text-foreground">
                {profile?.displayName ?? "Neighbor"}
              </p>
              <p className="text-[11px] capitalize text-muted-foreground">{profile?.role ?? "guest"}</p>
            </div>
            <ChevronDown className="hidden size-4 text-muted-foreground lg:block" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="px-2 py-1.5 font-normal">
          <p className="text-sm font-semibold text-foreground">{profile?.displayName ?? "Neighbor"}</p>
          <p className="text-xs text-muted-foreground">{profile?.email ?? "Community member"}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/profile" />}>
          <User className="size-4" />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/profile/settings" />}>
          <Settings className="size-4" />
          Settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            void signOut();
          }}
        >
          <LogOut className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});
