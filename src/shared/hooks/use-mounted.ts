"use client";

import { useSyncExternalStore } from "react";

/** Returns true after client hydration to avoid SSR mismatches. */
export function useMounted() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
