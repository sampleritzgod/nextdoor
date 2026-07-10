"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Command, Search } from "lucide-react";

import { mainNavItems, userNavItems } from "@/shared/config/navigation";
import { SearchInput } from "@/shared/components/molecules/search-input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { cn } from "@/shared/lib/utils";

const quickLinks = [...mainNavItems, ...userNavItems];

export function CommandSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const navigateSearch = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      setOpen(false);
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    },
    [router],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = quickLinks.filter((item) =>
    item.title.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "hidden h-10 w-full max-w-xl items-center gap-3 rounded-lg border border-border bg-card px-4 text-left text-sm text-muted-foreground transition-colors hover:border-input md:flex",
          className,
        )}
      >
        <Search className="size-4 shrink-0" />
        <span className="flex-1">Search community, people, listings...</span>
        <kbd className="hidden items-center gap-1 rounded-md border border-border bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground lg:inline-flex">
          <Command className="size-3" />K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl gap-0 overflow-hidden border-border bg-card p-0">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle className="text-base font-semibold text-foreground">Command Search</DialogTitle>
          </DialogHeader>
          <div className="border-b border-border px-5 py-3">
            <SearchInput
              value={query}
              onValueChange={setQuery}
              onSearch={navigateSearch}
              placeholder="Search or jump to a page..."
              className="w-full"
            />
          </div>
          <div className="max-h-[360px] overflow-y-auto p-2">
            {filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    router.push(item.href);
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-foreground transition-colors hover:bg-muted"
                >
                  <Icon className="size-4 text-muted-foreground" />
                  {item.title}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">No matches found.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
