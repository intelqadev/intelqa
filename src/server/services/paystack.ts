import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "../db/client";
import { env } from "../env";
import { fail } from "../lib/http";
import { notify } from "./notify";
import { planEnd } from "./premium";

const { payments, premiumPlans, premiumGrants, commissions } = schema;
const API = "https://api.paystack.co";

const PAY_DOWN = "We couldn't reach Paystack. If you've already paid, don't pay again: try this page in a few minutes.";

/** One Paystack API call. Never logs the key or the request body (it can hold account numbers). */
async function call<T>(path: string, init?: { method: string; body: unknown }, opts: { down?: string; refusable?: boolean } = {}): Promise<T> {
  if (!env.PAYSTACK_SECRET_KEY) fail(503, "Payments aren't set up yet");
  const res = await fetch(`${API}${path}`, {
    method: init?.method ?? "GET",
    headers: { authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, "content-type": "application/json" },
    body: init ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(20_000),
  }).catch((e) => {
    console.error("[paystack]", path, e);
    return null;
  });
  const json = (await res?.json().catch(() => null)) as { status: boolean; message?: string; data: T } | null;
  if (!res?.ok || !json?.status) {
    console.error("[paystack]", path.split("?")[0], res?.status, json?.message);
    if (opts.refusable && res && res.status >= 400 && res.status < 500) throw new PaystackRefused(json?.message ?? "Refused");
    fail(503, opts.down ?? PAY_DOWN);
  }
  return json.data;
}

/** Paystack answered, and said no (a bad account number, an unknown bank). */
export class PaystackRefused extends Error {}

type Checkout = {
  userId: string;
  email: string;
  plan: typeof premiumPlans.$inferSelect;
  /** What the student pays, after any discount. */
  priceNaira: number;
  discount: { id: string; offNaira: number } | null;
  /** The student's partner, when the split can be sent. */
  partner: { id: string; subaccount: string; commissionNaira: number } | null;
  returnTo: string;
};

/**
 * Opens a checkout and returns Paystack's page for it. With a partner, the payment is split: the
 * partner's subaccount gets exactly their commission. transaction_charge is the part that stays with
 * IntelQA, and bearer "account" puts Paystack's fee on IntelQA's part, so the partner's ₦500 is never cut.
 */
export async function openCheckout(o: Checkout) {
  const reference = `iq-${randomBytes(12).toString("hex")}`;
  const split = o.partner && o.partner.commissionNaira > 0 && o.priceNaira > o.partner.commissionNaira ? o.partner : null;
  await db.insert(payments).values({
    userId: o.userId,
    planId: o.plan.id,
    reference,
    amountNaira: o.priceNaira,
    fullPriceNaira: o.plan.priceNaira,
    discountId: o.discount?.id ?? null,
    discountNaira: o.discount?.offNaira ?? 0,
    partnerId: split?.id ?? null,
    commissionNaira: split?.commissionNaira ?? 0,
  });
  const { authorization_url } = await call<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: o.email,
      amount: o.priceNaira * 100,
      currency: "NGN",
      reference,
      // The return page reads the reference to confirm the payment.
      callback_url: `${o.returnTo}${o.returnTo.includes("?") ? "&" : "?"}reference=${reference}`,
      ...(split ? { subaccount: split.subaccount, transaction_charge: (o.priceNaira - split.commissionNaira) * 100, bearer: "account" } : {}),
    },
  });
  return { reference, url: authorization_url };
}

/**
 * Asks Paystack what happened to a payment and gives Premium if it was paid. The only way money turns
 * into access: the return page, the webhook and the admin's "Check again" all end here, in any order
 * and any number of times, and the student still gets exactly one grant.
 */
export async function settlePayment(reference: string) {
  const [p] = await db.select({ pay: payments, plan: premiumPlans }).from(payments).innerJoin(premiumPlans, eq(premiumPlans.id, payments.planId)).where(eq(payments.reference, reference));
  if (!p) fail(404, "We don't have that payment");
  if (p.pay.status === "paid") return "paid" as const;

  const tx = await call<{ status: string; amount: number; currency: string; channel?: string; paid_at?: string; gateway_response?: string }>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (tx.status !== "success") {
    // "failed" isn't final here: a student can go back to the same Paystack page and pay.
    const status = tx.status === "failed" || tx.status === "abandoned" || tx.status === "reversed" ? "failed" : "pending";
    await db.update(payments).set({ status, note: tx.gateway_response ?? tx.status }).where(and(eq(payments.id, p.pay.id), ne(payments.status, "paid")));
    return status;
  }
  if (tx.currency !== "NGN" || tx.amount < p.pay.amountNaira * 100) {
    console.error("[paystack] amount mismatch", reference, tx.amount, tx.currency);
    await db.update(payments).set({ status: "failed", note: `Paid ${tx.amount / 100} ${tx.currency}, expected ${p.pay.amountNaira} NGN` }).where(and(eq(payments.id, p.pay.id), ne(payments.status, "paid")));
    return "failed" as const;
  }

  const until = planEnd(p.plan);
  const first = await db.transaction(async (t) => {
    const [row] = await t
      .update(payments)
      .set({ status: "paid", channel: tx.channel ?? null, note: null, paidAt: tx.paid_at ? new Date(tx.paid_at) : new Date() })
      .where(and(eq(payments.id, p.pay.id), ne(payments.status, "paid")))
      .returning({ id: payments.id });
    if (!row) return false;
    await t.insert(premiumGrants).values({ userId: p.pay.userId, planId: p.plan.id, source: "paystack", paymentId: p.pay.id, until }).onConflictDoNothing();
    // The split already paid the partner; this is their record of it.
    if (p.pay.partnerId && p.pay.commissionNaira > 0) {
      await t.insert(commissions).values({ partnerId: p.pay.partnerId, paymentId: p.pay.id, userId: p.pay.userId, amountNaira: p.pay.commissionNaira }).onConflictDoNothing();
    }
    return true;
  });
  if (first) {
    const day = until.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
    await notify([p.pay.userId], { kind: "premium", title: "You're on Premium", body: `Payment received. Everything is open until ${day}.`, url: "/me/premium" }).catch((e) => console.error("[premium] notify", e));
  }
  return "paid" as const;
}

/** Paystack signs the raw webhook body with the secret key. */
export function validSignature(rawBody: string, signature: string | undefined) {
  if (!env.PAYSTACK_SECRET_KEY || !signature) return false;
  const want = Buffer.from(createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex"));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}

/* ── Banks and partner subaccounts ── */

export type Bank = { name: string; code: string };

/** Used when there's no Paystack key (laptops, tests). Codes are Paystack's. */
const FALLBACK_BANKS: Bank[] = [
  { name: "Access Bank", code: "044" },
  { name: "Ecobank Nigeria", code: "050" },
  { name: "Fidelity Bank", code: "070" },
  { name: "First Bank of Nigeria", code: "011" },
  { name: "First City Monument Bank", code: "214" },
  { name: "Guaranty Trust Bank", code: "058" },
  { name: "Keystone Bank", code: "082" },
  { name: "Kuda Bank", code: "50211" },
  { name: "Moniepoint MFB", code: "50515" },
  { name: "OPay Digital Services Limited (OPay)", code: "999992" },
  { name: "PalmPay", code: "999991" },
  { name: "Polaris Bank", code: "076" },
  { name: "Stanbic IBTC Bank", code: "221" },
  { name: "Sterling Bank", code: "232" },
  { name: "Union Bank of Nigeria", code: "032" },
  { name: "United Bank For Africa", code: "033" },
  { name: "Wema Bank", code: "035" },
  { name: "Zenith Bank", code: "057" },
];

let bankCache: { at: number; banks: Bank[] } | null = null;
const BANK_TTL_MS = 24 * 3600 * 1000;

/** Nigerian banks Paystack can pay into, cached for a day. */
export async function listBanks(): Promise<Bank[]> {
  if (!env.PAYSTACK_SECRET_KEY) return FALLBACK_BANKS;
  if (bankCache && Date.now() - bankCache.at < BANK_TTL_MS) return bankCache.banks;
  try {
    const rows = await call<{ name: string; code: string; active?: boolean }[]>("/bank?country=nigeria&perPage=100", undefined, { down: "We couldn't load the bank list. Try again in a minute." });
    const banks = rows.filter((b) => b.active !== false).map((b) => ({ name: b.name, code: b.code })).sort((a, b) => a.name.localeCompare(b.name));
    bankCache = { at: Date.now(), banks };
    return banks;
  } catch (e) {
    console.error("[paystack] bank list", e instanceof Error ? e.message : e);
    return bankCache?.banks ?? FALLBACK_BANKS;
  }
}

export async function bankName(code: string) {
  return (await listBanks()).find((b) => b.code === code)?.name ?? null;
}

const NO_ACCOUNT = "We couldn't find that account. Check the number and the bank.";

/** The name on an account, as the bank has it. Without a key (laptops) any 10-digit number passes as a test account. */
export async function resolveAccount(bankCode: string, accountNumber: string): Promise<string> {
  if (!/^\d{10}$/.test(accountNumber)) fail(404, NO_ACCOUNT);
  if (!env.PAYSTACK_SECRET_KEY) {
    if (env.NODE_ENV === "production") fail(503, "Bank checks aren't set up yet. Try again later.");
    return "TEST ACCOUNT";
  }
  try {
    const r = await call<{ account_name: string }>(
      `/bank/resolve?account_number=${accountNumber}&bank_code=${encodeURIComponent(bankCode)}`,
      undefined,
      { down: "We couldn't check that account right now. Try again in a minute.", refusable: true },
    );
    return r.account_name;
  } catch (e) {
    if (e instanceof PaystackRefused) fail(404, NO_ACCOUNT);
    throw e;
  }
}

/**
 * Creates the partner's Paystack subaccount, or points the existing one at a new bank account.
 * percentage_charge is only Paystack's default; every checkout overrides it with transaction_charge.
 * Returns null without a key (laptops), so nothing fake is ever stored as a subaccount.
 */
export async function upsertSubaccount(p: { name: string; contactEmail: string | null; subaccount: string | null }, bank: { bankCode: string; accountNumber: string }) {
  if (!env.PAYSTACK_SECRET_KEY) {
    if (env.NODE_ENV === "production") fail(503, "Payouts aren't set up yet. Try again later.");
    return null;
  }
  const body = {
    business_name: p.name,
    settlement_bank: bank.bankCode,
    account_number: bank.accountNumber,
    percentage_charge: 90,
    description: "IntelQA partner",
    ...(p.contactEmail ? { primary_contact_email: p.contactEmail } : {}),
  };
  try {
    const r = await call<{ subaccount_code: string }>(
      p.subaccount ? `/subaccount/${encodeURIComponent(p.subaccount)}` : "/subaccount",
      { method: p.subaccount ? "PUT" : "POST", body },
      { down: "We couldn't reach Paystack to save the account. Try again in a minute.", refusable: true },
    );
    return r.subaccount_code ?? p.subaccount;
  } catch (e) {
    if (e instanceof PaystackRefused) fail(422, "Paystack wouldn't accept that account. Check the bank and number, or try another account.");
    throw e;
  }
}
