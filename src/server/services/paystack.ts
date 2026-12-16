import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "../db/client";
import { env } from "../env";
import { fail } from "../lib/http";
import { notify } from "./notify";
import { planEnd } from "./premium";

const { payments, premiumPlans, premiumGrants } = schema;
const API = "https://api.paystack.co";

async function call<T>(path: string, init?: { method: string; body: unknown }): Promise<T> {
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
    console.error("[paystack]", path, res?.status, json?.message);
    fail(503, "We couldn't reach Paystack. If you've already paid, don't pay again: try this page in a few minutes.");
  }
  return json.data;
}

/** Opens a checkout for one semester and returns Paystack's page for it. */
export async function openCheckout(opts: { userId: string; email: string; plan: typeof premiumPlans.$inferSelect; returnTo: string }) {
  const reference = `iq-${randomBytes(12).toString("hex")}`;
  await db.insert(payments).values({ userId: opts.userId, planId: opts.plan.id, reference, amountNaira: opts.plan.priceNaira });
  const { authorization_url } = await call<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: { email: opts.email, amount: opts.plan.priceNaira * 100, currency: "NGN", reference, callback_url: opts.returnTo },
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
