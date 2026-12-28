"use client";
import { ApiError } from "./api";
import { PREMIUM_EVENT } from "./premium-event";
import { getDiscount } from "./referral";

export { PREMIUM_EVENT };

/** What the locked-feature sheet shows: a heading and, optionally, a line under it. */
export type PremiumAsk = { title: string; body?: string };

/**
 * Opens the Premium sheet from anywhere. `reason` becomes the heading ("You've done today's 3 free
 * drills"); `body` is the line under it.
 */
export function askForPremium(reason: string, body?: string) {
  window.dispatchEvent(new CustomEvent<string | PremiumAsk>(PREMIUM_EVENT, { detail: body ? { title: reason, body } : reason }));
}

/** True when an error means "this needs Premium". The sheet says so already, so don't show it as a failure too. */
export const isPremiumError = (e: unknown) => e instanceof ApiError && e.status === 402;

export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
export const longDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

/** The code from a /d/CODE discount link, kept by src/lib/referral.ts until the student pays. */
export function savedDiscount(): string | null {
  return getDiscount()?.code ?? null;
}
