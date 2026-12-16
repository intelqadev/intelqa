import { Hono } from "hono";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { env } from "../env";
import { fail, parse } from "../lib/http";
import { accessOf, paymentsReady, planEnd, planOnSale } from "../services/premium";
import { openCheckout, settlePayment, validSignature } from "../services/paystack";
import type { AppEnv } from "../types";

const { payments } = schema;

export const premiumRoutes = new Hono<AppEnv>();
export const paystackWebhook = new Hono<AppEnv>();

/** GET /premium — what the Premium screen shows: this student's access, and the semester on sale. */
premiumRoutes.get("/", async (c) => {
  const user = c.get("user");
  const [access, plan] = await Promise.all([accessOf(user), planOnSale()]);
  const covered = !!plan && !!access.until && access.until >= planEnd(plan);
  return c.json({
    ...access,
    plan: plan ? { id: plan.id, name: plan.name, priceNaira: plan.priceNaira, endsOn: plan.endsOn } : null,
    // Admins can pay before launch, to try the whole flow with real money.
    canPay: !!plan && !covered && paymentsReady() && (access.limitsOn || user.role !== "student"),
    needsEmail: !user.email,
  });
});

/** POST /premium/checkout — opens a Paystack page for the semester on sale. */
premiumRoutes.post("/checkout", async (c) => {
  const user = c.get("user");
  const body = parse(z.object({ planId: z.string().uuid(), email: z.string().trim().email().optional() }), await c.req.json());
  const [access, plan] = await Promise.all([accessOf(user), planOnSale()]);
  if (!plan) fail(409, "Premium isn't on sale right now");
  // The price can change while the screen is open. Never charge for something they didn't see.
  if (plan.id !== body.planId) fail(409, "The offer has changed. Reload the page to see the new one.");
  if (!access.limitsOn && user.role === "student") fail(409, "Everything is free for now, so there's nothing to pay yet");
  if (access.until && access.until >= planEnd(plan)) fail(409, "You already have Premium for this semester");
  const email = user.email ?? body.email;
  if (!email) fail(422, "Add an email address for your receipt");
  const origin = env.APP_URL ?? new URL(c.req.url).origin;
  return c.json(await openCheckout({ userId: user.id, email, plan, returnTo: `${origin}/me/premium` }), 201);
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
