"use client";

/**
 * Partner and discount links remembered on this phone.
 *  - /r/CODE → `iq-ref`: the first partner link opened wins and is kept 30 days. It is sent with
 *    setup (partnerCode) and then cleared.
 *  - /d/CODE → `iq-discount`: an admin discount link, same rules. The Premium page prices with it.
 * Stored as JSON { code, at } with `at` in ms, plus the partner details once looked up so
 * Welcome and Setup can show them without another request.
 */

const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
const REF = "iq-ref";
const DISCOUNT = "iq-discount";

/** What GET /api/public/partner/:code returns. */
export type PublicPartner = {
  code: string;
  kind: "centre" | "ambassador";
  name: string;
  area: string | null;
  logoUrl: string | null;
  initials: string;
  stage?: string | null;
  path: "university" | "jamb" | "professional" | null;
  live: boolean;
  paused: boolean;
};

/** What GET /api/public/discount/:code returns. */
export type PublicDiscount = {
  code: string;
  label: string;
  percentOff: number | null;
  nairaOff: number | null;
  path: string | null;
  endsAt: string | null;
  valid: boolean;
  reason?: string;
};

export type Stored<T> = { code: string; at: number; info?: T };

/** Codes are short readable words: upper-case A–Z, 0–9 and "-". */
export function cleanCode(raw: string) {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32);
}

function read<T>(key: string): Stored<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Stored<T>;
    if (!v?.code || typeof v.at !== "number" || Date.now() - v.at > DAYS_30) {
      localStorage.removeItem(key);
      return null;
    }
    return v;
  } catch {
    return null;
  }
}

/** Saves a code unless a different one is already held (first link wins). Returns what is kept. */
function write<T>(key: string, code: string): Stored<T> | null {
  const c = cleanCode(code);
  const had = read<T>(key);
  if (had || !c) return had;
  const v: Stored<T> = { code: c, at: Date.now() };
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
  return v;
}

function attach<T>(key: string, code: string, info: T) {
  const had = read<T>(key);
  if (!had || had.code !== code) return;
  try {
    localStorage.setItem(key, JSON.stringify({ ...had, info }));
  } catch {}
}

function clear(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export const getReferral = () => read<PublicPartner>(REF);
export const setReferral = (code: string) => write<PublicPartner>(REF, code);
/** Keeps the looked-up partner with the code, so later screens can show its name offline. */
export const rememberPartner = (p: PublicPartner) => attach(REF, p.code, p);
export const clearReferral = () => clear(REF);

export const getDiscount = () => read<PublicDiscount>(DISCOUNT);
export const setDiscount = (code: string) => write<PublicDiscount>(DISCOUNT, code);
export const rememberDiscount = (d: PublicDiscount) => attach(DISCOUNT, d.code, d);
export const clearDiscount = () => clear(DISCOUNT);

/** Short offer line for a discount, e.g. "20% off" or "₦1,000 off". */
export function discountOffer(d: Pick<PublicDiscount, "percentOff" | "nairaOff">) {
  if (d.percentOff) return `${d.percentOff}% off`;
  if (d.nairaOff) return `₦${d.nairaOff.toLocaleString()} off`;
  return "A discount";
}
