import { Hono } from "hono";
import { z } from "zod";
import { and, asc, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { fail, parse } from "../../lib/http";
import { lagosDate } from "../../lib/time";
import { initials } from "../../lib/names";
import { notify } from "../../services/notify";
import { planEnd, planLabel } from "../../services/premium";
import { hasPaid, stageLabel } from "../../services/partners";
import { attemptDetail, scorecard } from "../../services/scorecard";
import type { AppEnv } from "../../types";

const { users, institutions, partners, premiumGrants, premiumPlans, payments, discounts } = schema;

/** Super admins only (see index.ts): every student, on every path, with their record. */
export const adminStudentRoutes = new Hono<AppEnv>();

const average = sql<number | null>`(select round(avg(greatest(a.score, 0) / nullif(a.max_score, 0) * 100))::int from attempts a where a.user_id = "users"."id" and a.submitted_at is not null)`;
const lastActive = sql<Date | null>`(select max(a.submitted_at) from attempts a where a.user_id = "users"."id")`;
const premium = sql<boolean>`exists (select 1 from premium_grants g where g.user_id = "users"."id" and g.revoked_at is null and g.until > now())`;

const ListQuery = z.object({
  q: z.string().trim().max(80).optional(),
  path: z.enum(["university", "jamb", "professional"]).optional(),
  institution: z.string().uuid().optional(),
  stage: z.string().trim().max(60).optional(),
  /** A partner id, or "none". */
  partner: z.string().max(40).optional(),
  premium: z.enum(["yes", "no"]).optional(),
  /** "yes": practised in the last 7 days; "no": not. */
  active: z.enum(["yes", "no"]).optional(),
  sort: z.enum(["name", "recent", "average", "joined"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
});

const PAGE = 50;

/** GET /admin/students — search and filter every student. */
adminStudentRoutes.get("/", async (c) => {
  const q = parse(ListQuery, c.req.query());
  const where: (SQL | undefined)[] = [eq(users.role, "student")];
  if (q.q) {
    const like = `%${q.q}%`;
    where.push(sql`(${users.displayName} ilike ${like} or ${users.email} ilike ${like} or ${users.phone} ilike ${like})`);
  }
  if (q.path) where.push(q.path === "university" ? sql`coalesce(${users.path}, 'university') = 'university'` : eq(users.path, q.path));
  if (q.institution) where.push(eq(users.institutionId, q.institution));
  if (q.stage) where.push(eq(users.stage, q.stage));
  if (q.partner === "none") where.push(isNull(users.partnerId));
  else if (q.partner && z.string().uuid().safeParse(q.partner).success) where.push(eq(users.partnerId, q.partner));
  if (q.premium) where.push(q.premium === "yes" ? premium : sql`not ${premium}`);
  if (q.active) where.push(q.active === "yes" ? sql`${lastActive} > now() - interval '7 days'` : sql`coalesce(${lastActive} < now() - interval '7 days', true)`);
  const order = {
    name: [asc(users.displayName)],
    recent: [sql`${lastActive} desc nulls last`],
    average: [sql`${average} desc nulls last`],
    joined: [desc(users.createdAt)],
  }[q.sort];

  const cond = and(...where);
  const [rows, total] = await Promise.all([
    db
      .select({ u: users, inst: institutions, partner: partners.name, premium, average, lastActive })
      .from(users)
      .leftJoin(institutions, eq(institutions.id, users.institutionId))
      .leftJoin(partners, eq(partners.id, users.partnerId))
      .where(cond)
      .orderBy(...order)
      .limit(PAGE)
      .offset((q.page - 1) * PAGE),
    db.$count(users, cond),
  ]);
  return c.json({
    rows: rows.map((r) => ({
      id: r.u.id,
      name: r.u.displayName ?? "No name yet",
      email: r.u.email ?? r.u.phone,
      path: r.u.path ?? (r.u.institutionId ? "university" : null),
      institution: r.inst?.shortCode ?? null,
      stage: stageLabel(r.u, r.inst),
      level: r.u.level,
      partner: r.partner,
      premium: r.premium,
      average: r.average == null ? null : Number(r.average),
      lastActive: r.lastActive,
    })),
    total,
    page: q.page,
    pageSize: PAGE,
  });
});

async function student(id: string) {
  const [row] = z.string().uuid().safeParse(id).success
    ? await db.select({ u: users, inst: institutions, partner: partners }).from(users).leftJoin(institutions, eq(institutions.id, users.institutionId)).leftJoin(partners, eq(partners.id, users.partnerId)).where(eq(users.id, id))
    : [];
  if (!row) fail(404, "Student not found");
  return row;
}

/** GET /admin/students/:id — profile, partner, sharing, Premium history and the scorecard. */
adminStudentRoutes.get("/:id", async (c) => {
  const { u, inst, partner } = await student(c.req.param("id"));
  const pays = await db
    .select({ p: payments, plan: premiumPlans, discount: discounts.label })
    .from(payments)
    .innerJoin(premiumPlans, eq(premiumPlans.id, payments.planId))
    .leftJoin(discounts, eq(discounts.id, payments.discountId))
    .where(and(eq(payments.userId, u.id), eq(payments.status, "paid")));
  const grants = await db
    .select({ g: premiumGrants, plan: premiumPlans })
    .from(premiumGrants)
    .leftJoin(premiumPlans, eq(premiumPlans.id, premiumGrants.planId))
    .where(and(eq(premiumGrants.userId, u.id), eq(premiumGrants.source, "admin")));
  const history = [
    ...pays.map((r) => ({ kind: "payment" as const, label: planLabel(r.plan), at: r.p.paidAt ?? r.p.createdAt, amountNaira: r.p.amountNaira })),
    ...pays.filter((r) => r.p.discountNaira > 0).map((r) => ({ kind: "discount" as const, label: r.discount ?? "Discount", at: r.p.paidAt ?? r.p.createdAt, amountNaira: r.p.discountNaira })),
    ...grants.map((r) => ({ kind: "grant" as const, label: `${r.plan ? planLabel(r.plan) : "Premium"}${r.g.note ? ` · ${r.g.note}` : ""}${r.g.revokedAt ? " (ended)" : ""}`, at: r.g.createdAt, amountNaira: 0 })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  return c.json({
    profile: {
      id: u.id,
      name: u.displayName,
      initials: initials(u.displayName),
      email: u.email,
      phone: u.phone,
      path: u.path ?? (u.institutionId ? "university" : null),
      institution: inst ? { id: inst.id, name: inst.name, shortCode: inst.shortCode } : null,
      stage: stageLabel(u, inst),
      level: u.level,
      examDate: u.examDate,
      joinedAt: u.createdAt,
      suspended: u.suspended,
      hiddenFromBoards: u.hiddenFromBoards,
    },
    partner: partner ? { id: partner.id, kind: partner.kind, name: partner.name, code: partner.code, source: u.partnerSource, at: u.partnerAt } : null,
    shareScores: u.shareScores,
    premiumHistory: history,
    scorecard: await scorecard(u.id),
  });
});

adminStudentRoutes.get("/:id/scorecard", async (c) => {
  const { u } = await student(c.req.param("id"));
  const course = c.req.query("course");
  return c.json(await scorecard(u.id, { courseId: course && z.string().uuid().safeParse(course).success ? course : undefined }));
});

adminStudentRoutes.get("/:id/attempts/:attemptId", async (c) => {
  const { u } = await student(c.req.param("id"));
  return c.json(await attemptDetail(u.id, c.req.param("attemptId")));
});

/**
 * POST /admin/students/:id/partner { partnerId | null } — fixes who brought a student. Only future payments
 * follow the change: commissions already paid stay with whoever earned them.
 */
adminStudentRoutes.post("/:id/partner", async (c) => {
  const { u } = await student(c.req.param("id"));
  const { partnerId } = parse(z.object({ partnerId: z.string().uuid().nullable() }), await c.req.json());
  if (partnerId) {
    const [p] = await db.select({ id: partners.id }).from(partners).where(eq(partners.id, partnerId));
    if (!p) fail(404, "Partner not found");
  }
  await db.update(users).set({ partnerId, partnerSource: partnerId ? "admin" : null, partnerAt: partnerId ? new Date() : null }).where(eq(users.id, u.id));
  return c.json({ ok: true, paidBefore: await hasPaid(u.id) });
});

/** POST /admin/students/:id/premium { planId, note } — give Premium by hand, from the student's page. */
adminStudentRoutes.post("/:id/premium", async (c) => {
  const { u } = await student(c.req.param("id"));
  const body = parse(z.object({ planId: z.string().uuid(), note: z.string().trim().max(200).optional() }), await c.req.json());
  const [plan] = await db.select().from(premiumPlans).where(eq(premiumPlans.id, body.planId));
  if (!plan || plan.endsOn < lagosDate()) fail(422, "Pick a plan that hasn't ended");
  const [has] = await db.select({ id: premiumGrants.id }).from(premiumGrants).where(and(eq(premiumGrants.userId, u.id), eq(premiumGrants.planId, plan.id), isNull(premiumGrants.revokedAt)));
  if (has) fail(409, `${u.displayName ?? "This student"} already has ${planLabel(plan)}`);
  await db.insert(premiumGrants).values({ userId: u.id, planId: plan.id, source: "admin", until: planEnd(plan), note: body.note, grantedBy: c.get("user").id });
  await notify([u.id], { kind: "premium", title: "You're on Premium", body: `Everything is open for ${planLabel(plan)}.`, url: "/me/premium" });
  return c.json({ ok: true }, 201);
});
