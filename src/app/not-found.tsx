import Link from "next/link";

import { siteConfig } from "@/shared/config/site";
import { Button } from "@/shared/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 text-center">
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
        <p className="max-w-md text-muted-foreground">
          This page doesn&apos;t exist in {siteConfig.name}. It may have been moved or removed.
        </p>
      </div>
      <Link href="/">
        <Button>Back to {siteConfig.name}</Button>
      </Link>
    </div>
  );
}
