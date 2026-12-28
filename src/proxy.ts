import { NextResponse, type NextRequest } from "next/server";

/**
 * Two front doors, one project:
 *   www.intelqa.com  → the marketing site (files under src/app/site, served at "/").
 *   app.intelqa.com  → the student app, the admin console and the partner dashboards.
 * The bare domain goes to www. Locally, www.localhost:3000 is the site and localhost:3000 (or
 * app.localhost:3000) is the app; /site still works on the app host so the page is easy to open.
 *
 * Also E17: Opera Mini (extreme/data-saver mode) runs almost no JavaScript, so those students get
 * a plain page with the link to copy into Chrome.
 */

/** Paths the site serves itself. Anything else asked of www goes on to the app. */
const SITE_PATHS = /^\/(|about|team|book|pricing|faq|contact|features|how-it-works|centres|schools|privacy|terms)$/;

function siteHost(host: string) {
  const h = host.toLowerCase();
  return h.startsWith("www.") || h === "intelqa.com" || h.startsWith("intelqa.com:");
}

function appOrigin(req: NextRequest) {
  const env = process.env.NEXT_PUBLIC_APP_URL;
  if (env) return env.replace(/\/$/, "");
  const host = (req.headers.get("host") ?? "").replace(/^www\./, "");
  return `${req.nextUrl.protocol}//${host.startsWith("intelqa.com") ? "app." + host : host}`;
}

export function proxy(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  if (/Opera Mini|OPiOS.*Mini/i.test(ua)) {
    return NextResponse.rewrite(new URL("/unsupported.html", request.url));
  }

  const host = request.headers.get("host") ?? "";
  const { pathname, search } = request.nextUrl;

  if (siteHost(host)) {
    // intelqa.com → www.intelqa.com
    if (/^intelqa\.com/i.test(host)) {
      return NextResponse.redirect(`https://www.intelqa.com${pathname}${search}`, 308);
    }
    if (SITE_PATHS.test(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = pathname === "/" ? "/site" : `/site${pathname}`;
      return NextResponse.rewrite(url);
    }
    // Sign-in, partner and friend links, anything in the app: send it to app.intelqa.com.
    return NextResponse.redirect(`${appOrigin(request)}${pathname}${search}`, 307);
  }

  return NextResponse.next();
}

export const config = {
  // Pages only: skip the API, build assets and anything with a file extension (sw.js, icons…).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
