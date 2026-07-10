import {
  AlertTriangle,
  Bell,
  Calendar,
  Home,
  Search,
  ShoppingBag,
  User,
  Users,
} from "lucide-react";

const sidebarItems = [
  { icon: Home, label: "Community Feed", active: true },
  { icon: ShoppingBag, label: "Marketplace", active: false },
  { icon: AlertTriangle, label: "Alerts", active: false },
  { icon: Calendar, label: "Events", active: false },
  { icon: Users, label: "Members", active: false },
  { icon: User, label: "Profile", active: false },
] as const;

export function DashboardMockup({ className = "" }: { className?: string }) {
  return (
    <div
      className={`w-full max-w-[700px] overflow-hidden rounded-xl border border-border bg-background shadow-[0_20px_50px_-12px_rgba(0,0,0,0.12)] ${className}`}
    >
      {/* Browser chrome */}
      <div className="flex items-center gap-3 border-b border-border bg-muted px-4 py-3">
        <div className="flex items-center gap-1.5">
          <div className="size-3 rounded-full bg-[#FCA5A5]" />
          <div className="size-3 rounded-full bg-[#FCD34D]" />
          <div className="size-3 rounded-full bg-[#86EFAC]" />
        </div>
        <div className="flex flex-1 items-center rounded-md border border-border bg-background px-3 py-1.5">
          <span className="truncate text-xs text-muted-foreground">
            app.homecircle.in/feed
          </span>
        </div>
      </div>

      <div className="flex min-h-[420px]">
        {/* Sidebar */}
        <aside className="hidden w-[180px] shrink-0 border-r border-border bg-muted p-3 sm:block">
          <div className="mb-4 flex items-center gap-2 px-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-sm">
              🏠
            </span>
            <div>
              <p className="text-xs font-semibold text-foreground">HomeCircle</p>
              <p className="text-[10px] text-muted-foreground">Koramangala 4th Block</p>
            </div>
          </div>
          <nav className="space-y-0.5">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`flex items-center gap-2 rounded-md px-2 py-2 text-xs font-medium ${
                    item.active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Main panel */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <div className="flex items-center gap-3 border-b border-border px-4 py-3">
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2">
              <Search className="size-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Search your community...</span>
            </div>
            <button
              type="button"
              className="relative flex size-8 items-center justify-center rounded-lg border border-border bg-background"
              aria-label="Notifications"
            >
              <Bell className="size-4 text-muted-foreground" />
              <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-primary" />
            </button>
            <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              AK
            </div>
          </div>

          {/* Dashboard content */}
          <div className="flex-1 space-y-3 p-4">
            {/* Alert card */}
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900/40 dark:bg-red-950/20">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-md bg-background text-sm">
                    🚨
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      Water supply maintenance
                    </p>
                    <p className="text-[10px] text-muted-foreground">Emergency Alert · 2m ago</p>
                  </div>
                </div>
                <span className="rounded bg-red-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  High
                </span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-foreground/80">
                Scheduled maintenance tomorrow 9 AM – 1 PM. Please store water in advance.
              </p>
            </div>

            {/* Feed post */}
            <div className="rounded-lg border border-border bg-background p-3">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground">
                  PS
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">Priya S. · Villa 45</p>
                  <p className="text-[10px] text-muted-foreground">Community Feed · 15m ago</p>
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-foreground/80">
                Looking for recommendations for a reliable electrician in Block B. Any verified
                neighbors who can help?
              </p>
            </div>

            {/* Marketplace listing */}
            <div className="rounded-lg border border-border bg-background p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-md bg-muted text-sm">
                    🛒
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-foreground">Rohan M. · Apt 402</p>
                    <p className="text-[10px] text-muted-foreground">Marketplace</p>
                  </div>
                </div>
                <p className="text-xs font-bold text-primary">₹3,500</p>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-foreground/80">
                Solid teak study table — compact, ideal for WFH. Pick up from B-402.
              </p>
            </div>

            {/* Event card */}
            <div className="rounded-lg border border-border bg-background p-3">
              <div className="flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-md bg-primary/10">
                  <Calendar className="size-3.5 text-primary" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-foreground">Society Diwali Mela</p>
                  <p className="text-[10px] text-muted-foreground">Sat, 25 Oct · Clubhouse · 48 attending</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
