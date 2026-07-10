import Link from "next/link";
import { CheckCircle2, Shield, Users } from "lucide-react";

import { ThemeToggle } from "@/shared/components/layout/theme-toggle";
import { siteConfig } from "@/shared/config/site";

const highlights = [
  {
    icon: Users,
    title: "Private community circle",
    body: "Connect only with verified neighbors in your society or colony.",
  },
  {
    icon: Shield,
    title: "Safer by design",
    body: "Address verification and member approval keep your circle trusted.",
  },
  {
    icon: CheckCircle2,
    title: "Everything local",
    body: "Feed, marketplace, events, alerts, and chat — all in one place.",
  },
];

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-svh w-full bg-muted text-foreground">
      <div className="mx-auto grid min-h-svh w-full max-w-[1400px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <aside className="relative hidden overflow-hidden border-r border-border bg-card lg:flex lg:flex-col">
          <div className="relative flex flex-1 flex-col justify-between p-10 xl:p-14">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-lg border border-border bg-muted text-xl">
                🏠
              </span>
              <span className="text-xl font-bold tracking-tight text-foreground">{siteConfig.name}</span>
            </Link>

            <div className="max-w-lg space-y-8 py-16">
              <div className="space-y-4">
                <p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">
                  Private community network
                </p>
                <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground xl:text-5xl">
                  Your neighborhood, organized for real life
                </h1>
                <p className="text-base leading-relaxed text-muted-foreground xl:text-lg">
                  Join verified neighbors, share updates, trade locally, and stay safe —
                  designed for Indian communities.
                </p>
              </div>

              <ul className="space-y-4">
                {highlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.title}
                      className="flex gap-4 rounded-xl border border-border bg-card p-4 shadow-elevation-1"
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                        <Icon className="size-5" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.title}</p>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="text-xs font-medium text-muted-foreground">
              Trusted private circles for societies, colonies & apartments across India.
            </p>
          </div>
        </aside>

        <main className="flex min-h-svh flex-col">
          <div className="flex items-center justify-between border-b border-border bg-card px-5 py-4 lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted text-base">
                🏠
              </span>
              <span className="text-base font-bold text-foreground">{siteConfig.name}</span>
            </Link>
            <ThemeToggle />
          </div>

          <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-12 lg:px-12 xl:px-16">
            <div className="w-full max-w-[480px]">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
