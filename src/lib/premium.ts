"use client";
import { ApiError } from "./api";
import { PREMIUM_EVENT } from "./premium-event";

export { PREMIUM_EVENT };

/** Opens the Premium sheet from anywhere, with the reason at the top. */
export function askForPremium(reason: string) {
  window.dispatchEvent(new CustomEvent(PREMIUM_EVENT, { detail: reason }));
}

/** True when an error means "this needs Premium". The sheet says so already, so don't show it as a failure too. */
export const isPremiumError = (e: unknown) => e instanceof ApiError && e.status === 402;

export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;
export const longDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
