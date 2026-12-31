import { NextResponse, type NextRequest } from "next/server";

/**
 * One origin, multiple experiences:
 *   /               → the landing page (public/site-home.html)
 *   /privacy, /terms → legal pages under src/app/site; other old marketing addresses redirect to /
 *   /app, /app/dashboard, ... → existing application routes
 * Existing application URLs such as /home and /practise remain available.
 *
 * Also E17: Opera Mini (extreme/data-saver mode) runs almost no JavaScript, so those students get
 * a plain page with the link to copy into Chrome.
 */

/** Marketing pages that still render from src/app/site (legal pages the app and Paystack link to). */
const SITE_PATHS = /^\/(privacy|terms)\/?$/;

/**
 * The old multi-page marketing site was replaced by the single landing page at /.
 * Its addresses send people to the closest tab there so old links and bookmarks still land somewhere useful.
 */
const OLD_SITE: Record<string, string> = {
  features: "/#learning-deck",
  "how-it-works": "/#through-the-q",
  book: "/#book-a-demo",
  contact: "/#book-a-demo",
  centres: "/#book-a-demo",
  schools: "/#book-a-demo",
  pricing: "/",
  about: "/",
  team: "/",
  faq: "/",
  resources: "/",
};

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

  // The home page is the standalone landing page (its own styles, loader and scroll effects).
  if (pathname === "/") {
    return NextResponse.rewrite(new URL("/site-home.html", request.url));
  }

  // Old marketing addresses, typed directly or through /site/…, go to the landing page.
  const old = normalizedPath.replace(/^\/site(?=\/|$)/, "").replace(/^\//, "");
  const viaSite = /^\/site(\/|$)/.test(normalizedPath);
  if (Object.hasOwn(OLD_SITE, old) || (viaSite && !SITE_PATHS.test(`/${old}`))) {
    return NextResponse.redirect(new URL(Object.hasOwn(OLD_SITE, old) ? OLD_SITE[old] : "/", request.url), 307);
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
