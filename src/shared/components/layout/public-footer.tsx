import Link from "next/link";

import { siteConfig } from "@/shared/config/site";
import { Separator } from "@/shared/components/ui/separator";

const footerLinks = {
  product: [
    { title: "Features", href: "#features" },
    { title: "Safety", href: "#" },
    { title: "For Business", href: "#" },
  ],
  company: [
    { title: "About", href: "#" },
    { title: "Blog", href: "#" },
    { title: "Careers", href: "#" },
  ],
  legal: [
    { title: "Privacy", href: "#" },
    { title: "Terms", href: "#" },
    { title: "Guidelines", href: "#" },
  ],
} as const;

export function PublicFooter() {
  return (
    <footer className="w-full border-t border-border bg-card">
      <div className="mx-auto w-full max-w-[1400px] px-8 py-16">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-1 space-y-4">
            <Link href="/" className="flex items-center gap-2 transition-transform hover:scale-[1.01] w-fit">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-sm shadow-xs" aria-hidden>🏠</span>
              <span className="text-base font-bold tracking-tight text-foreground">{siteConfig.name}</span>
            </Link>
            <p className="text-body-sm leading-relaxed text-muted-foreground">
              {siteConfig.tagline}
            </p>
          </div>

          {Object.entries(footerLinks).map(([section, links]) => (
            <div key={section} className="space-y-4">
              <h3 className="text-caption font-bold uppercase tracking-wider text-foreground">{section}</h3>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link.title}>
                    <Link
                      href={link.href}
                      className="text-body-sm font-medium text-muted-foreground transition-colors hover:text-primary"
                    >
                      {link.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Separator className="my-10 bg-border" />

        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row text-center sm:text-left">
          <p className="text-caption font-medium text-muted-foreground">
            © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
          </p>
          <p className="flex items-center gap-1.5 text-caption font-medium text-muted-foreground">
            <span>Made with</span>
            <span className="font-bold text-primary">💚</span>
            <span>for neighborhoods in India</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
