/**
 * Where the two front doors live. www.intelqa.com is the marketing site; app.intelqa.com is the app.
 * Locally the site is http://www.localhost:3000 and the app is http://localhost:3000.
 */
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://www.localhost:3000").replace(/\/$/, "");

/** Absolute link into the app, e.g. appUrl("/sign-in"). */
export const appUrl = (path = "/") => `${APP_URL}${path.startsWith("/") ? path : `/${path}`}`;
/** Absolute link to the marketing site, e.g. siteUrl("/centres"). */
export const siteUrl = (path = "/") => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
