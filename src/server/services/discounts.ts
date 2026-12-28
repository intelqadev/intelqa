/**
 * Admin offers shared as /d/CODE links. Only IntelQA gives discounts, and a discount comes out of
 * IntelQA's share: the partner's commission is never cut.
 */
import { and, eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { naira } from "../lib/names";
import { hasPaid, normaliseCode } from "./partners";
import type { User } from "../types";

const { discounts, payments } = schema;

export type Discount = typeof discounts.$inferSelect;

const PATH_NAMES = { university: "university students", jamb: "JAMB candidates", professional: "professional exam students" } as const;

export async function discountByCode(code: string) {
  const c = normaliseCode(code);
  if (!/^[A-Z0-9-]{2,24}$/.test(c)) return null;
  const [d] = await db.select().from(discounts).where(eq(discounts.code, c));
  return d ?? null;
}

/** Paid payments that used the offer. Pending checkouts don't use it up. */
export const usesOf = (discountId: string) => db.$count(payments, and(eq(payments.discountId, discountId), eq(payments.status, "paid")));

export function discountStatus(d: Discount, now = new Date()): "on" | "scheduled" | "ended" | "off" {
  if (!d.active) return "off";
  if (d.endsAt && d.endsAt < now) return "ended";
  if (d.startsAt > now) return "scheduled";
  return "on";
}

export const offerText = (d: Pick<Discount, "percentOff" | "nairaOff">) => (d.percentOff ? `${d.percentOff}% off` : `${naira(d.nairaOff ?? 0)} off`);

/** Whether the offer can be used now, by this student if one is given, and if not, why, in words they can act on. */
export async function checkDiscount(d: Discount, user?: Pick<User, "id" | "path"> | null): Promise<{ valid: boolean; reason?: string }> {
  const status = discountStatus(d);
  if (status === "off") return { valid: false, reason: "This offer has been switched off." };
  if (status === "ended") return { valid: false, reason: "This offer has ended." };
  if (status === "scheduled") {
    const day = d.startsAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Lagos" });
    return { valid: false, reason: `This offer starts on ${day}.` };
  }
  if (d.maxUses != null && (await usesOf(d.id)) >= d.maxUses) return { valid: false, reason: "This offer has been used up." };
  if (user) {
    if (d.path && (user.path ?? "university") !== d.path) return { valid: false, reason: `This offer is for ${PATH_NAMES[d.path]}.` };
    if (d.firstPaymentOnly && (await hasPaid(user.id))) return { valid: false, reason: "This offer is for a first payment only." };
  }
  return { valid: true };
}

/**
 * The price after the offer. `floor` keeps the charge above what has to be paid out of it
 * (the partner's commission plus a little for Paystack), so the offer is cut short instead.
 */
export function priceWith(fullNaira: number, d: Pick<Discount, "percentOff" | "nairaOff"> | null, floor: number) {
  if (!d) return { priceNaira: fullNaira, offNaira: 0 };
  const off = d.percentOff ? Math.round((fullNaira * d.percentOff) / 100) : (d.nairaOff ?? 0);
  const priceNaira = Math.max(Math.min(fullNaira, floor), fullNaira - off);
  return { priceNaira, offNaira: fullNaira - priceNaira };
}

/** Paystack's smallest charge is ₦50; this leaves room over it. */
const MIN_CHARGE_NAIRA = 100;

/**
 * What this student pays for a plan right now, with an optional /d code, and the partner the split goes to.
 * The checkout and the Premium page both use this, so the page never shows a price the checkout won't charge.
 */
export async function quote(user: Pick<User, "id" | "path" | "partnerId">, plan: { priceNaira: number }, code?: string | null) {
  const [partner] = user.partnerId ? await db.select().from(schema.partners).where(eq(schema.partners.id, user.partnerId)) : [];
  const split = partner && partner.status === "live" && partner.paystackSubaccount ? partner : null;
  const floor = (split?.commissionNaira ?? 0) + MIN_CHARGE_NAIRA;

  let discount: Discount | null = null;
  let discountError: string | undefined;
  if (code) {
    const d = await discountByCode(code);
    const check = d ? await checkDiscount(d, user) : { valid: false, reason: "We couldn't find that offer." };
    if (d && check.valid) discount = d;
    else discountError = check.reason;
  }
  const { priceNaira, offNaira } = priceWith(plan.priceNaira, discount, floor);
  return { priceNaira, offNaira, discount, discountError, partner: partner ?? null, split };
}
