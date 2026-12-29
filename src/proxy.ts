import { NextResponse, type NextRequest } from "next/server";

/**
 * One origin, multiple experiences:
 *   /, /about, /features, ... → marketing pages under src/app/site
 *   /app, /app/dashboard, ... → existing application routes
 * Existing application URLs such as /home and /practise remain available.
 *
 * Also E17: Opera Mini (extreme/data-saver mode) runs almost no JavaScript, so those students get
 * a plain page with the link to copy into Chrome.
 */

const SITE_PATHS = /^\/(|about|team|book|pricing|faq|contact|features|how-it-works|centres|schools|privacy|terms|resources)\/?$/;

const ROUTE_ALIASES: Record<string, string> = {
  "/login": "/sign-in",
  "/register": "/sign-in",
  "/app/dashboard": "/home",
  "/app/practice": "/practise",
  "/app/past-questions": "/practise",
  "/app/profile": "/me",
};

export function proxy(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  if (/Opera Mini|OPiOS.*Mini/i.test(ua)) {
    return NextResponse.rewrite(new URL("/unsupported.html", request.url));
  }

  const { pathname } = request.nextUrl;
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const alias = ROUTE_ALIASES[normalizedPath];
  if (alias) {
    const url = request.nextUrl.clone();
    url.pathname = alias;
    return NextResponse.rewrite(url);
  }

  if (SITE_PATHS.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? "/site" : `/site${pathname.replace(/\/+$/, "")}`;
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  // Pages only: skip the API, build assets and anything with a file extension (sw.js, icons…).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
