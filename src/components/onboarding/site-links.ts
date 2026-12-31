import { appUrl, siteUrl } from "@/lib/hosts";
import type { LandingLinks } from "./landing";
import { CONTACT } from "@/components/site/content";

/** Support inbox; change it in src/components/site/content.ts. */
export const SUPPORT = CONTACT.support;

/** Marketing and application links share the current site origin. */
export const SITE_LINKS: LandingLinks = {
  home: siteUrl("/"),
  website: siteUrl("/"),
  start: appUrl("/register"),
  signIn: appUrl("/login"),
  admin: appUrl("/admin/sign-in"),
  centres: siteUrl("/#book-a-demo"),
  help: `mailto:${SUPPORT}?subject=${encodeURIComponent("Help with IntelQA")}`,
  privacy: siteUrl("/privacy"),
  terms: siteUrl("/terms"),
};

/** Links used by the same landing content when it is embedded inside the application. */
export const APP_LINKS: LandingLinks = {
  ...SITE_LINKS,
  home: "/welcome",
  start: "/register",
  signIn: "/sign-in",
  admin: "/admin/sign-in",
};
