import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "../db/client";
import { env } from "../env";
import { fail, parse } from "../lib/http";
import { accessOf, paymentsReady, planEnd, planFor, planLabel, plansAfter } from "../services/premium";
import { quote } from "../services/discounts";
import { hasPaid } from "../services/partners";
import { initials, naira } from "../lib/names";
import { openCheckout, settlePayment, validSignature } from "../services/paystack";
import type { AppEnv, User } from "../types";

const { payments, partners, premiumGrants, premiumPlans } = schema;

export const premiumRoutes = new Hono<AppEnv>();
export const paystackWebhook = new Hono<AppEnv>();

/** The student's partner as the Premium page shows it, and whether they can still add one. */
async function partnerBit(user: User) {
  const paid = await hasPaid(user.id);
  if (!user.partnerId) return { partner: null, canAddPartner: !paid };
  const [p] = await db.select({ name: partners.name }).from(partners).where(eq(partners.id, user.partnerId));
  return { partner: p ? { name: p.name, initials: initials(p.name) } : null, canAddPartner: false };
}

/** The plan behind the student's current Premium, for "Premium until 30 April · First semester 2026/2027". */
async function activeLabel(userId: string, until: Date) {
  const [g] = await db
    .select({ name: premiumPlans.name, label: premiumPlans.label })
    .from(premiumGrants)
    .leftJoin(premiumPlans, eq(premiumPlans.id, premiumGrants.planId))
    .where(and(eq(premiumGrants.userId, userId), isNull(premiumGrants.revokedAt), gt(premiumGrants.until, new Date())))
    .orderBy(desc(premiumGrants.until))
    .limit(1);
  return { until, label: g?.name ? planLabel({ name: g.name, label: g.label }) : "Premium" };
}

/** Renewal is due in the last three weeks of a cycle, or once one has run out. */
const RENEW_WINDOW_MS = 21 * 864e5;

/**
 * GET /premium?discount=CODE — what the Premium screen shows: access, the plan on sale on the student's
 * path, the price after a /d offer, their partner and what they can renew into.
 */
premiumRoutes.get("/", async (c) => {
  const user = c.get("user");
  const [access, plan] = await Promise.all([accessOf(user), planFor(user)]);
  const covered = !!plan && !!access.until && access.until >= planEnd(plan);
  const q = plan ? await quote(user, plan, c.req.query("discount")) : null;
  const hadBefore = (await db.$count(premiumGrants, eq(premiumGrants.userId, user.id))) > 0;
  const next = await plansAfter(user, access.until ?? new Date());
  const due = access.until ? access.until.getTime() - Date.now() < RENEW_WINDOW_MS : hadBefore;
  return c.json({
    ...access,
    active: access.until ? await activeLabel(user.id, access.until) : null,
    plan: plan ? { id: plan.id, name: plan.name, label: planLabel(plan), description: plan.description, priceNaira: plan.priceNaira, startsOn: plan.startsOn, endsOn: plan.endsOn } : null,
    notOnSale: !plan,
    ...(await partnerBit(user)),
    discount:
      q?.discount
        ? { code: q.discount.code, label: q.discount.label, percentOff: q.discount.percentOff, nairaOff: q.discount.nairaOff, priceNaira: q.priceNaira, endsAt: q.discount.endsAt }
        : null,
    discountError: q?.discountError ?? null,
    renew: { due, nextPlans: next.map((p) => ({ id: p.id, label: planLabel(p), priceNaira: p.priceNaira, startsOn: p.startsOn, endsOn: p.endsOn })) },
    // Admins can pay before launch, to try the whole flow with real money.
    canPay: !!plan && !covered && paymentsReady() && (access.limitsOn || user.role !== "student"),
    needsEmail: !user.email,
    lastPayment: await lastPayment(user.id),
  });
});

/** The latest paid payment, for the receipt line. */
async function lastPayment(userId: string) {
  const [p] = await db
    .select({ amountNaira: payments.amountNaira, paidAt: payments.paidAt, reference: payments.reference })
    .from(payments)
    .where(and(eq(payments.userId, userId), eq(payments.status, "paid")))
    .orderBy(desc(payments.paidAt))
    .limit(1);
  return p ? { amountNaira: p.amountNaira, paidAt: p.paidAt, at: p.paidAt, reference: p.reference } : null;
}

const CheckoutBody = z.object({
  planId: z.string().uuid(),
  discountCode: z.string().trim().max(30).optional(),
  email: z.string().trim().email().optional(),
  /** The price the page showed. When given and it no longer matches, the checkout stops with a 409. */
  priceNaira: z.number().int().positive().optional(),
});

/** POST /premium/checkout — opens a Paystack page for the plan on sale, split with the student's partner. */
premiumRoutes.post("/checkout", async (c) => {
  const user = c.get("user");
  const body = parse(CheckoutBody, await c.req.json());
  const [access, plan] = await Promise.all([accessOf(user), planFor(user)]);
  if (!plan) fail(409, "Premium isn't on sale right now");
  const q = await quote(user, plan, body.discountCode);
  // The price can change while the screen is open. Never charge for something they didn't see.
  if (plan.id !== body.planId || (body.priceNaira !== undefined && body.priceNaira !== q.priceNaira) || (body.discountCode && !q.discount)) {
    const why = body.discountCode && !q.discount ? `${q.discountError ?? "That offer can't be used."} ` : "";
    return c.json({ error: `${why}The price is now ${naira(q.priceNaira)}. Check it before you pay.`, priceNaira: q.priceNaira, ...(q.discount ? { label: q.discount.label } : {}) }, 409);
  }
  if (!access.limitsOn && user.role === "student") fail(409, "Everything is free for now, so there's nothing to pay yet");
  if (access.until && access.until >= planEnd(plan)) fail(409, "You already have Premium for this cycle");
  const email = user.email ?? body.email;
  if (!email) fail(422, "Add an email address for your receipt");
  const origin = env.APP_URL ?? new URL(c.req.url).origin;
  const checkout = await openCheckout({
    userId: user.id,
    email,
    plan,
    priceNaira: q.priceNaira,
    discount: q.discount ? { id: q.discount.id, offNaira: q.offNaira } : null,
    partner: q.split ? { id: q.split.id, subaccount: q.split.paystackSubaccount!, commissionNaira: q.split.commissionNaira } : null,
    returnTo: `${origin}/me/premium`,
  });
  return c.json(checkout, 201);
});

/** GET /premium/verify/:reference — the return page asks where a payment stands. */
premiumRoutes.get("/verify/:reference", async (c) => {
  const user = c.get("user");
  const reference = c.req.param("reference");
  const [mine] = await db.select({ id: payments.id }).from(payments).where(and(eq(payments.reference, reference), eq(payments.userId, user.id)));
  if (!mine) fail(404, "We don't have that payment");
  const status = await settlePayment(reference);
  const access = status === "paid" ? await accessOf(user) : null;
  return c.json({ status, ...(access?.until ? { until: access.until } : {}) });
});

/** POST /premium/confirm — the student is back from Paystack; check the payment now instead of waiting for the webhook. */
premiumRoutes.post("/confirm", async (c) => {
  const { reference } = parse(z.object({ reference: z.string().min(1).max(100) }), await c.req.json());
  const [mine] = await db.select({ id: payments.id }).from(payments).where(and(eq(payments.reference, reference), eq(payments.userId, c.get("user").id)));
  if (!mine) fail(404, "We don't have that payment");
  return c.json({ status: await settlePayment(reference) });
});

/**
 * POST /webhooks/paystack — covers students who pay and close the tab. The event only says which payment
 * to look at; settlePayment asks Paystack for the facts. Errors return 5xx so Paystack sends it again.
 */
paystackWebhook.post("/", async (c) => {
  const raw = await c.req.text();
  if (!validSignature(raw, c.req.header("x-paystack-signature"))) fail(401, "Bad signature");
  const event = JSON.parse(raw) as { event: string; data?: { reference?: string } };
  if (event.event === "charge.success" && event.data?.reference) {
    // The Paystack account may take payments for other things; those aren't ours to retry.
    const [known] = await db.select({ id: payments.id }).from(payments).where(eq(payments.reference, event.data.reference));
    if (known) await settlePayment(event.data.reference);
  }
  return c.json({ ok: true });
});
