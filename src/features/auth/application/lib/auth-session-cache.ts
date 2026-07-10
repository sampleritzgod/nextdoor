import type { AuthSession } from "@/features/auth/domain";
import type { Community } from "@/features/communities/domain";
import { QUERY_CACHE } from "@/shared/lib/query/cache-config";

const STORAGE_KEY = "hc:auth-bootstrap";
const COOKIE_KEY = "hc-bootstrap";

export type AuthBootstrapPayload = {
  session: AuthSession;
  community: Pick<Community, "id" | "name"> | null;
  updatedAt: number;
};

function isBrowser() {
  return typeof window !== "undefined";
}

export function readAuthCache(): AuthBootstrapPayload | null {
  if (!isBrowser()) return null;

  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as AuthBootstrapPayload;
    if (!parsed?.session?.user?.id) return null;

    const age = Date.now() - (parsed.updatedAt ?? 0);
    if (age > QUERY_CACHE.USER * QUERY_CACHE.GC_MULTIPLIER) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function writeAuthCache(payload: Omit<AuthBootstrapPayload, "updatedAt">) {
  if (!isBrowser()) return;

  try {
    const entry: AuthBootstrapPayload = {
      ...payload,
      updatedAt: Date.now(),
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Storage full or private mode.
  }
}

export function clearAuthCache() {
  if (!isBrowser()) return;
  sessionStorage.removeItem(STORAGE_KEY);
  clearBootstrapCookie();
}

export function readBootstrapCookie(): AuthBootstrapPayload | null {
  if (!isBrowser()) return null;

  try {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${COOKIE_KEY}=`));

    if (!match) return null;

    const value = decodeURIComponent(match.slice(COOKIE_KEY.length + 1));
    const parsed = JSON.parse(value) as AuthBootstrapPayload;
    if (!parsed?.session?.user?.id) return null;

    clearBootstrapCookie();
    writeAuthCache(parsed);
    return parsed;
  } catch {
    return null;
  }
}

export function clearBootstrapCookie() {
  if (!isBrowser()) return;
  document.cookie = `${COOKIE_KEY}=; path=/; max-age=0; SameSite=Lax`;
}

export function resolveInitialBootstrap(): AuthBootstrapPayload | null {
  return readBootstrapCookie() ?? readAuthCache();
}

export const BOOTSTRAP_COOKIE_NAME = COOKIE_KEY;
