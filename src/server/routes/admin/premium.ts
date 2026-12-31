import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { fail, parse } from "../../lib/http";
import { lagosDate } from "../../lib/time";
import { normaliseContact } from "../../middleware/auth";
import { notify } from "../../services/notify";
import { limitsOn, paymentsReady, planEnd, planLabel, planOnSale, putOnSale } from "../../services/premium";
import { settlePayment } from "../../services/paystack";
import type { AppEnv } from "../../types";

const { premiumSettings, premiumPlans, premiumGrants, payments, users, institutions } = schema;

/** Super admins only (see index.ts): semesters, the launch switch, payments and who has Premium. */
export const adminPremiumRoutes = new Hono<AppEnv>();

const who = { name: users.displayName, email: users.email, phone: users.phone };

adminPremiumRoutes.get("/", async (c) => {
  const [on, plans, paid, recent, grants, [active]] = await Promise.all([
    limitsOn(),
    db.select({ p: premiumPlans, institution: institutions.shortCode }).from(premiumPlans).leftJoin(institutions, eq(institutions.id, premiumPlans.institutionId)).orderBy(desc(premiumPlans.endsOn), desc(premiumPlans.createdAt)),
    db.select({ planId: payments.planId, n: sql<number>`count(*)::int`, naira: sql<number>`sum(${payments.amountNaira})::int` }).from(payments).where(eq(payments.status, "paid")).groupBy(payments.planId),
    db.select({ p: payments, plan: premiumPlans.name, ...who }).from(payments).innerJoin(users, eq(users.id, payments.userId)).innerJoin(premiumPlans, eq(premiumPlans.id, payments.planId)).orderBy(desc(payments.createdAt)).limit(50),
    db.select({ g: premiumGrants, ...who }).from(premiumGrants).innerJoin(users, eq(users.id, premiumGrants.userId)).orderBy(desc(premiumGrants.createdAt)).limit(100),
    db.select({ n: sql<number>`count(distinct ${premiumGrants.userId})::int` }).from(premiumGrants).where(and(isNull(premiumGrants.revokedAt), gt(premiumGrants.until, new Date()))),
  ]);
  return c.json({
    limitsOn: on,
    paymentsReady: paymentsReady(),
    students: active.n,
    totalStudents: await db.$count(users, eq(users.role, "student")),
    plans: plans.map(({ p, institution }) => {
      const sold = paid.find((x) => x.planId === p.id);
      return { id: p.id, name: p.name, label: planLabel(p), description: p.description, path: p.path, institutionId: p.institutionId, institution, priceNaira: p.priceNaira, startsOn: p.startsOn, endsOn: p.endsOn, onSale: p.onSale && p.endsOn >= lagosDate(), ended: p.endsOn < lagosDate(), paid: sold?.n ?? 0, naira: sold?.naira ?? 0 };
    }),
    payments: recent.map(({ p, plan, name, email, phone }) => ({ id: p.id, reference: p.reference, amountNaira: p.amountNaira, discountNaira: p.discountNaira, commissionNaira: p.commissionNaira, status: p.status, channel: p.channel, note: p.note, createdAt: p.createdAt, plan, student: name ?? email ?? phone, contact: email ?? phone })),
    grants: grants.map(({ g, name, email, phone }) => ({ id: g.id, source: g.source, until: g.until, note: g.note, revokedAt: g.revokedAt, createdAt: g.createdAt, student: name ?? email ?? phone, contact: email ?? phone })),
  });
});

/** PATCH /admin/premium — the launch switch. */
adminPremiumRoutes.patch("/", async (c) => {
  const body = parse(z.object({ limitsOn: z.boolean() }), await c.req.json());
  if (body.limitsOn && !(await planOnSale())) fail(422, "Put a semester on sale first, or students would hit the limits with nothing to buy");
  const set = { limitsOn: body.limitsOn, updatedBy: c.get("user").id, updatedAt: new Date() };
  await db.insert(premiumSettings).values({ id: 1, ...set }).onConflictDoUpdate({ target: premiumSettings.id, set });
  return c.json({ limitsOn: body.limitsOn });
});

const PlanBody = z.object({
  name: z.string().trim().min(3).max(80),
  // Paystack's minimum charge is ₦50; the top guards against an extra zero.
  priceNaira: z.number().int().min(100).max(50_000),
  endsOn: z.string().date(),
  startsOn: z.string().date().nullish(),
  /** Who it's for. Professional plans name their exam body; a university plan can name one university, or leave it empty for the rest. */
  path: z.enum(["university", "jamb", "professional"]).optional(),
  institutionId: z.string().uuid().nullish(),
  label: z.string().trim().max(80).nullish(),
  description: z.string().trim().max(200).nullish(),
});

adminPremiumRoutes.post("/plans", async (c) => {
  const body = parse(PlanBody, await c.req.json());
  if (body.endsOn < lagosDate()) fail(422, "The last day has already passed");
  if (body.path === "professional" && !body.institutionId) fail(422, "Pick the exam body this plan is for");
  if (body.startsOn && body.startsOn >= body.endsOn) fail(422, "The first day has to come before the last day");
  const [p] = await db.insert(premiumPlans).values(body).returning();
  return c.json({ id: p.id }, 201);
});

/** PATCH /admin/premium/plans/:id — a later last day also extends everyone who already has that semester. */
adminPremiumRoutes.patch("/plans/:id", async (c) => {
  const id = c.req.param("id");
  const { onSale, ...body } = parse(PlanBody.partial().extend({ onSale: z.boolean().optional() }), await c.req.json());
  const [plan] = await db.select().from(premiumPlans).where(eq(premiumPlans.id, id));
  if (!plan) fail(404, "Semester not found");
  const endsOn = body.endsOn ?? plan.endsOn;
  const startsOn = body.startsOn === undefined ? plan.startsOn : body.startsOn;
  if (startsOn && startsOn >= endsOn) fail(422, "The first day has to come before the last day");
  if (endsOn < plan.endsOn && (await db.$count(premiumGrants, eq(premiumGrants.planId, id)))) {
    fail(409, "Students already have this semester, so its last day can only move later");
  }
  if (onSale && endsOn < lagosDate()) fail(422, "This semester has ended");
  if (onSale === false && plan.onSale && (await limitsOn())) fail(409, "Turn the free limits off first, or put another semester on sale instead");
  if (Object.keys(body).length) await db.update(premiumPlans).set(body).where(eq(premiumPlans.id, id));
  if (endsOn > plan.endsOn) await db.update(premiumGrants).set({ until: planEnd({ endsOn }) }).where(eq(premiumGrants.planId, id));
  if (onSale !== undefined) await putOnSale(id, onSale);
  return c.json({ ok: true });
});

/** POST /admin/premium/grants — give Premium by hand: a bank transfer, a course rep, a prize. */
adminPremiumRoutes.post("/grants", async (c) => {
  const body = parse(z.object({ contact: z.string().trim().min(5).max(120), planId: z.string().uuid(), note: z.string().trim().max(200).optional() }), await c.req.json());
  const [plan] = await db.select().from(premiumPlans).where(eq(premiumPlans.id, body.planId));
  if (!plan || plan.endsOn < lagosDate()) fail(422, "Pick a semester that hasn't ended");
  const contact = normaliseContact(body.contact);
  const [student] = await db.select({ id: users.id, name: users.displayName }).from(users).where(contact.includes("@") ? sql`lower(${users.email}) = ${contact}` : sql`regexp_replace(${users.phone}, '\\D', '', 'g') = ${contact}`);
  if (!student) fail(404, "No account with that email or phone. They need to sign up first.");
  const [has] = await db.select({ id: premiumGrants.id }).from(premiumGrants).where(and(eq(premiumGrants.userId, student.id), eq(premiumGrants.planId, plan.id), isNull(premiumGrants.revokedAt)));
  if (has) fail(409, `${student.name ?? "This student"} already has ${plan.name}`);
  await db.insert(premiumGrants).values({ userId: student.id, planId: plan.id, source: "admin", until: planEnd(plan), note: body.note, grantedBy: c.get("user").id });
  await notify([student.id], { kind: "premium", title: "You're on Premium", body: `Everything is open for ${plan.name}.`, url: "/me/premium" });
  return c.json({ name: student.name }, 201);
});

/** DELETE /admin/premium/grants/:id — ends access now (a refund, a mistake). The record stays. */
adminPremiumRoutes.delete("/grants/:id", async (c) => {
  const [g] = await db.update(premiumGrants).set({ revokedAt: new Date() }).where(and(eq(premiumGrants.id, c.req.param("id")), isNull(premiumGrants.revokedAt))).returning({ id: premiumGrants.id });
  if (!g) fail(404, "Already ended");
  return c.json({ ok: true });
});

/** POST /admin/premium/payments/:reference/check — "I paid but nothing happened". */
adminPremiumRoutes.post("/payments/:reference/check", async (c) => c.json({ status: await settlePayment(c.req.param("reference")) }));
