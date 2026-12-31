import { Hono } from "hono";
import { z } from "zod";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { fail, parse } from "../../lib/http";
import { firstNameOf, initials } from "../../lib/names";
import { bankName, upsertSubaccount } from "../../services/paystack";
import { CODE_RE, INVITE_DAYS, checkCode, createInvite, institutionsById, inviteLink, normaliseCode, partnerById, partnerLink, stageLabel } from "../../services/partners";
import { partnerInviteMail, sendMail } from "../../services/mail";
import type { AppEnv } from "../../types";

const { partners, partnerMembers, partnerBankChanges, commissions, payments, users, institutions } = schema;

/** Super admins only (see index.ts): centres and ambassadors, their money and their bank changes. */
export const adminPartnerRoutes = new Hono<AppEnv>();

const counts = {
  students: sql<number>`(select count(*)::int from users u where u.partner_id = "partners"."id")`,
  paying: sql<number>`(select count(*)::int from users u where u.partner_id = "partners"."id" and exists (select 1 from premium_grants g where g.user_id = u.id and g.revoked_at is null and g.until > now()))`,
  paidOutNaira: sql<number>`(select coalesce(sum(k.amount_naira), 0)::int from commissions k where k.partner_id = "partners"."id" and k.status = 'paid')`,
};

/** Emails the owner their setup link. Never throws: the admin still gets the link to send by hand. */
async function mailOwner(p: { kind: "centre" | "ambassador"; name: string; contactName: string | null; commissionNaira: number }, to: string | null, url: string, adminId: string) {
  if (!to) return false;
  const [me] = await db.select({ first: users.firstName, surname: users.surname }).from(users).where(eq(users.id, adminId));
  const inviter = [me?.first, me?.surname].filter(Boolean).join(" ") || "The IntelQA team";
  return sendMail(
    partnerInviteMail({ to, inviter, kind: p.kind, role: "owner", partnerName: p.name, firstName: p.contactName?.split(/\s+/)[0], commissionNaira: p.commissionNaira, url, days: INVITE_DAYS }),
  ).catch(() => false);
}

/** GET /admin/partners?kind=&status= */
adminPartnerRoutes.get("/", async (c) => {
  const q = parse(z.object({ kind: z.enum(["centre", "ambassador"]).optional(), status: z.enum(["invited", "setting_up", "live", "paused"]).optional() }), c.req.query());
  const rows = await db
    .select({ p: partners, inst: institutions.shortCode, ...counts })
    .from(partners)
    .leftJoin(institutions, eq(institutions.id, partners.institutionId))
    .where(and(q.kind ? eq(partners.kind, q.kind) : undefined, q.status ? eq(partners.status, q.status) : undefined))
    .orderBy(desc(partners.createdAt));
  return c.json({
    rows: rows.map((r) => ({ id: r.p.id, kind: r.p.kind, name: r.p.name, initials: initials(r.p.name), area: r.p.area, institution: r.inst, code: r.p.code, students: r.students, paying: r.paying, paidOutNaira: r.paidOutNaira, status: r.p.status })),
  });
});

/** GET /admin/partners/check-code/:code — free, or a close one that is. */
adminPartnerRoutes.get("/check-code/:code", async (c) => {
  const r = await checkCode(c.req.param("code"), c.req.query("area"));
  if (r.invalid) return c.json({ free: false, error: "Use letters, numbers and dashes, 3 to 24 characters." });
  const [taken] = r.free ? [] : await db.select({ name: partners.name }).from(partners).where(eq(partners.code, normaliseCode(c.req.param("code"))));
  return c.json({ free: r.free, ...(r.suggestion ? { suggestion: r.suggestion } : {}), ...(taken ? { takenBy: taken.name } : {}) });
});

const CreateBody = z.object({
  kind: z.enum(["centre", "ambassador"]),
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(3).max(24),
  stages: z.array(z.string().trim().min(2).max(60)).max(12).default([]),
  institutionId: z.string().uuid().nullish(),
  area: z.string().trim().max(80).optional(),
  commissionNaira: z.number().int().min(0).max(5000).default(500),
  contactName: z.string().trim().min(2).max(80),
  contactEmail: z.string().trim().email(),
});

/** POST /admin/partners — creates the partner and the owner's setup link (sent by the admin). */
adminPartnerRoutes.post("/", async (c) => {
  const body = parse(CreateBody, await c.req.json());
  const code = normaliseCode(body.code);
  if (!CODE_RE.test(code)) fail(422, "Use letters, numbers and dashes in the code, 3 to 24 characters.");
  const check = await checkCode(code, body.area);
  if (!check.free) fail(409, check.suggestion ? `That code is taken. Try ${check.suggestion}.` : "That code is taken. Try another.");
  const [p] = await db
    .insert(partners)
    .values({ ...body, code, institutionId: body.institutionId ?? null, contactEmail: body.contactEmail.toLowerCase(), status: "invited", createdBy: c.get("user").id })
    .returning();
  const token = await createInvite({ partnerId: p.id, email: p.contactEmail, role: "owner", createdBy: c.get("user").id });
  const emailed = await mailOwner(p, p.contactEmail, inviteLink(token), c.get("user").id);
  return c.json({ partner: { ...p, link: partnerLink(p.code) }, setupLink: inviteLink(token), emailed }, 201);
});

async function partnerOr404(id: string) {
  const p = await partnerById(id);
  if (!p) fail(404, "Partner not found");
  return p;
}

const MONTHS_SHOWN = 6;

/** GET /admin/partners/:id — the partner's page: months, commissions, students, staff and bank. */
adminPartnerRoutes.get("/:id", async (c) => {
  const p = await partnerOr404(c.req.param("id"));
  const [studentRows, commissionRows, staff, [pending]] = await Promise.all([
    db
      .select({ u: users, premium: sql<boolean>`exists (select 1 from premium_grants g where g.user_id = "users"."id" and g.revoked_at is null and g.until > now())` })
      .from(users)
      .where(eq(users.partnerId, p.id))
      .orderBy(desc(users.partnerAt)),
    db
      .select({ k: commissions, u: users, paid: payments.amountNaira })
      .from(commissions)
      .innerJoin(users, eq(users.id, commissions.userId))
      .innerJoin(payments, eq(payments.id, commissions.paymentId))
      .where(eq(commissions.partnerId, p.id))
      .orderBy(desc(commissions.createdAt))
      .limit(500),
    db
      .select({ m: partnerMembers, name: users.displayName, email: users.email })
      .from(partnerMembers)
      .innerJoin(users, eq(users.id, partnerMembers.userId))
      .where(eq(partnerMembers.partnerId, p.id))
      .orderBy(asc(partnerMembers.createdAt)),
    db.select().from(partnerBankChanges).where(and(eq(partnerBankChanges.partnerId, p.id), eq(partnerBankChanges.status, "pending"))),
  ]);
  const insts = await institutionsById([p.institutionId, ...studentRows.map((r) => r.u.institutionId)]);

  // Calendar months, newest first: who joined by then, who paid in it, what was earned.
  const cycles = Array.from({ length: MONTHS_SHOWN }, (_, i) => {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 1));
    const inMonth = commissionRows.filter((k) => k.k.createdAt >= start && k.k.createdAt < end && k.k.status === "paid");
    return {
      label: start.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
      students: studentRows.filter((r) => (r.u.partnerAt ?? r.u.createdAt) < end).length,
      paying: new Set(inMonth.map((k) => k.k.userId)).size,
      earnedNaira: inMonth.reduce((s, k) => s + k.k.amountNaira, 0),
    };
  });

  return c.json({
    partner: { ...p, link: partnerLink(p.code), initials: initials(p.name), institution: p.institutionId ? (insts.get(p.institutionId)?.shortCode ?? null) : null },
    cycles,
    commissions: commissionRows.map((r) => ({ id: r.k.id, at: r.k.createdAt, student: r.u.displayName, firstName: firstNameOf(r.u), paidNaira: r.paid, commissionNaira: r.k.amountNaira, status: r.k.status })),
    students: studentRows.map((r) => ({
      id: r.u.id,
      name: r.u.displayName,
      stage: stageLabel(r.u, r.u.institutionId ? insts.get(r.u.institutionId) : null),
      premium: r.premium,
      sharing: r.u.shareScores === true,
      joinedAt: r.u.partnerAt,
      source: r.u.partnerSource,
    })),
    staff: staff.map((r) => ({ id: r.m.id, name: r.name, email: r.email, role: r.m.role, stages: r.m.stages, lastSeen: r.m.lastSeenAt })),
    bank: p.bankCode ? { bankName: p.bankName, last4: p.accountLast4, accountName: p.accountName, subaccount: !!p.paystackSubaccount } : null,
    pendingBankChange: pending ? { id: pending.id, bankName: pending.bankName, last4: pending.accountNumber.slice(-4), accountName: pending.accountName, at: pending.createdAt } : null,
  });
});

/** POST /admin/partners/:id/pause { reason } — the link stops taking new students and no split is sent. */
adminPartnerRoutes.post("/:id/pause", async (c) => {
  const p = await partnerOr404(c.req.param("id"));
  const body = parse(z.object({ reason: z.string().trim().max(200).optional() }), await c.req.json().catch(() => ({})));
  await db.update(partners).set({ status: "paused", pausedReason: body.reason ?? null }).where(eq(partners.id, p.id));
  return c.json({ status: "paused" });
});

/** POST /admin/partners/:id/resume — back to live if setup was finished, else back to setting up. */
adminPartnerRoutes.post("/:id/resume", async (c) => {
  const p = await partnerOr404(c.req.param("id"));
  const status = p.agreedAt && p.bankCode ? "live" : "setting_up";
  await db.update(partners).set({ status, pausedReason: null }).where(eq(partners.id, p.id));
  return c.json({ status });
});

/** PATCH /admin/partners/:id { commissionNaira } — applies to checkouts opened from now on. */
adminPartnerRoutes.patch("/:id", async (c) => {
  const p = await partnerOr404(c.req.param("id"));
  const body = parse(
    z.object({ commissionNaira: z.number().int().min(0).max(5000).optional(), name: z.string().trim().min(2).max(80).optional(), area: z.string().trim().max(80).optional(), stages: z.array(z.string().trim().min(2).max(60)).max(12).optional() }),
    await c.req.json(),
  );
  const [row] = Object.keys(body).length ? await db.update(partners).set(body).where(eq(partners.id, p.id)).returning() : [p];
  return c.json({ ...row, link: partnerLink(row.code) });
});

/** POST /admin/partners/:id/setup-link — a fresh owner link, when the first expired or went to the wrong person. */
adminPartnerRoutes.post("/:id/setup-link", async (c) => {
  const p = await partnerOr404(c.req.param("id"));
  const body = parse(z.object({ email: z.string().trim().email().optional() }), await c.req.json().catch(() => ({})));
  const to = body.email ?? p.contactEmail;
  const token = await createInvite({ partnerId: p.id, email: to, role: "owner", createdBy: c.get("user").id });
  const emailed = await mailOwner(p, to, inviteLink(token), c.get("user").id);
  return c.json({ setupLink: inviteLink(token), emailed }, 201);
});

/**
 * POST /admin/partners/:id/bank-change/:changeId/approve — points the Paystack subaccount at the new
 * account. The full number is wiped from our records once decided.
 */
adminPartnerRoutes.post("/:id/bank-change/:changeId/approve", async (c) => {
  const p = await partnerOr404(c.req.param("id"));
  const [ch] = await db.select().from(partnerBankChanges).where(and(eq(partnerBankChanges.id, c.req.param("changeId")), eq(partnerBankChanges.partnerId, p.id), eq(partnerBankChanges.status, "pending")));
  if (!ch) fail(404, "That change has already been decided");
  const subaccount = await upsertSubaccount({ name: p.name, contactEmail: p.contactEmail, subaccount: p.paystackSubaccount }, { bankCode: ch.bankCode, accountNumber: ch.accountNumber });
  await db
    .update(partners)
    .set({ paystackSubaccount: subaccount ?? p.paystackSubaccount, bankCode: ch.bankCode, bankName: ch.bankName ?? (await bankName(ch.bankCode)), accountLast4: ch.accountNumber.slice(-4), accountName: ch.accountName })
    .where(eq(partners.id, p.id));
  await db
    .update(partnerBankChanges)
    .set({ status: "approved", decidedBy: c.get("user").id, decidedAt: new Date(), accountNumber: `******${ch.accountNumber.slice(-4)}` })
    .where(eq(partnerBankChanges.id, ch.id));
  return c.json({ status: "approved" });
});

adminPartnerRoutes.post("/:id/bank-change/:changeId/reject", async (c) => {
  const p = await partnerOr404(c.req.param("id"));
  const [ch] = await db
    .update(partnerBankChanges)
    .set({ status: "rejected", decidedBy: c.get("user").id, decidedAt: new Date(), accountNumber: sql`'******' || right(${partnerBankChanges.accountNumber}, 4)` })
    .where(and(eq(partnerBankChanges.id, c.req.param("changeId")), eq(partnerBankChanges.partnerId, p.id), eq(partnerBankChanges.status, "pending")))
    .returning({ id: partnerBankChanges.id });
  if (!ch) fail(404, "That change has already been decided");
  return c.json({ status: "rejected" });
});

/** Mounted at /admin/commissions. */
export const adminCommissionRoutes = new Hono<AppEnv>();

/**
 * POST /admin/commissions/:id/reverse — marks a commission as taken back (a refund, a fake account).
 * The split already moved the money: recover it from the partner in Paystack; this keeps the books right.
 */
adminCommissionRoutes.post("/:id/reverse", async (c) => {
  const [k] = await db.update(commissions).set({ status: "reversed" }).where(and(eq(commissions.id, c.req.param("id")), eq(commissions.status, "paid"))).returning({ id: commissions.id });
  if (!k) fail(404, "Already reversed");
  return c.json({ status: "reversed" });
});
