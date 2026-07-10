"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { mainNavItems, userNavItems } from "@/shared/config/navigation";

const PREFETCH_ROUTES = [...mainNavItems.map((item) => item.href), ...userNavItems.map((item) => item.href)];

/** Preload likely next routes for instant sidebar navigation. */
export function useRoutePrefetch() {
  const router = useRouter();

  useEffect(() => {
    for (const href of PREFETCH_ROUTES) {
      router.prefetch(href);
    }
  }, [router]);

  const prefetch = (href: string) => {
    router.prefetch(href);
  };

  return { prefetch };
}
