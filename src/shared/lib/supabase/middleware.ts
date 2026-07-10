import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import {
  ADMIN_ROUTES,
  AUTH_ONLY_ROUTES,
  AUTH_ROUTES,
  ONBOARDING_ROUTES,
  PROTECTED_ROUTES,
  PUBLIC_ROUTES,
} from "@/features/auth/domain/constants";
import { env } from "@/shared/lib/env";

type RouteContext = {
  pathname: string;
  isPublic: boolean;
  isAuthRoute: boolean;
  isProtected: boolean;
  isAdmin: boolean;
  isOnboarding: boolean;
};

function matchRoute(pathname: string, routes: readonly string[]) {
  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

function getRouteContext(pathname: string): RouteContext {
  return {
    pathname,
    isPublic: matchRoute(pathname, PUBLIC_ROUTES) || pathname.startsWith("/api/public"),
    isAuthRoute: matchRoute(pathname, AUTH_ONLY_ROUTES),
    isProtected: matchRoute(pathname, PROTECTED_ROUTES),
    isAdmin: matchRoute(pathname, ADMIN_ROUTES),
    isOnboarding: matchRoute(pathname, ONBOARDING_ROUTES),
  };
}

/**
 * Lightweight session refresh — JWT/cookie only, no PostgreSQL.
 * Profile, community, role, and onboarding gates run client-side from cached auth.
 */
export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const ctx = getRouteContext(pathname);

  // Public routes: zero auth work.
  if (ctx.isPublic) {
    return {
      response: NextResponse.next({ request }),
      user: null,
    };
  }

  let supabaseResponse = NextResponse.next({ request });

  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { response: supabaseResponse, user: null };
  }

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  // Cookie/JWT read — no profile or community DB queries.
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const user = session?.user ?? null;
  const redirectUrl = request.nextUrl.clone();
  const needsAuth = ctx.isProtected || ctx.isAdmin || ctx.isOnboarding;

  if (!user && needsAuth) {
    redirectUrl.pathname = AUTH_ROUTES.LOGIN;
    redirectUrl.searchParams.set("redirect", pathname);
    return {
      response: NextResponse.redirect(redirectUrl),
      user: null,
    };
  }

  if (user && ctx.isAuthRoute) {
    redirectUrl.pathname = "/feed";
    redirectUrl.search = "";
    return {
      response: NextResponse.redirect(redirectUrl),
      user,
    };
  }

  return { response: supabaseResponse, user };
}
