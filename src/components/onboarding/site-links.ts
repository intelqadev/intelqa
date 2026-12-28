import { appUrl, siteUrl } from "@/lib/hosts";
import type { LandingLinks } from "./landing";
import { CONTACT } from "@/components/site/content";

/** Support inbox; change it in src/components/site/content.ts. */
export const SUPPORT = CONTACT.support;

/** Links from the marketing site: everything that signs in goes to app.intelqa.com. */
export const SITE_LINKS: LandingLinks = {
  home: siteUrl("/"),
  start: appUrl("/sign-in"),
  signIn: appUrl("/sign-in"),
  admin: appUrl("/admin/sign-in"),
  centres: siteUrl("/centres"),
  help: `mailto:${SUPPORT}?subject=${encodeURIComponent("Help with IntelQA")}`,
  privacy: siteUrl("/privacy"),
  terms: siteUrl("/terms"),
};

/** The same page inside the app: sign-in stays on this host, site pages go to www. */
export const APP_LINKS: LandingLinks = {
  ...SITE_LINKS,
  home: "/welcome",
  start: "/sign-in",
  signIn: "/sign-in",
  admin: "/admin/sign-in",
};
