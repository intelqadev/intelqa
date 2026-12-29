/**
 * Public URLs share one origin. The application is routed by path, not by hostname.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
/** Kept as an alias for existing callers that generate public application links. */
export const APP_URL = SITE_URL;

/** Absolute link into the app, e.g. appUrl("/sign-in"). */
export const appUrl = (path = "/") => `${APP_URL}${path.startsWith("/") ? path : `/${path}`}`;
/** Absolute link to the marketing site, e.g. siteUrl("/centres"). */
export const siteUrl = (path = "/") => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
