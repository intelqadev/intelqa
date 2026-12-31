import { Hono } from "hono";
import { z } from "zod";
import { and, asc, desc, eq, gt, gte, isNull, sql } from "drizzle-orm";
import QRCode from "qrcode";
import { db, schema } from "../db/client";
import { env } from "../env";
import { fail, parse } from "../lib/http";
import { firstNameOf, initials, naira } from "../lib/names";
import { publicImageUrl, putObject } from "../lib/storage";
import { checkFiles, formFiles, store } from "../lib/upload-files";
import { requirePartner } from "../middleware/partner";
import { startCardMaking } from "../services/card-maker";
import { bankName, listBanks, resolveAccount, upsertSubaccount } from "../services/paystack";
import { INVITE_DAYS, createInvite, institutionsById, inviteLink, membershipOf, partnerLink, stageLabel } from "../services/partners";
import { attemptDetail, scorecard, scorecardSummaries } from "../services/scorecard";
import { upcomingDiets } from "../services/paths";
import { planLabel } from "../services/premium";
import { partnerInviteMail, sendMail } from "../services/mail";
import { lagosWeekStart } from "../lib/time";
import type { AppEnv, PartnerMember, PartnerRow } from "../types";

const { partners, partnerMembers, partnerInvites, partnerBankChanges, commissions, payments, users, userCourses, premiumGrants, premiumPlans, cardDecks, cards, courses } = schema;

/**
 * /partner/* — the dashboards for tutorial centres (owner and tutors) and ambassadors.
 * Everything except /accept needs a membership; money, bank, staff and profile are the owner's.
 */
export const partnerRoutes = new Hono<AppEnv>();

const member = requirePartner();
const owner = requirePartner("owner");

/* ───────────── Joining ───────────── */

/** What's left for an owner to do before their link works. */
function nextStep(p: PartnerRow, role: PartnerMember["role"]): "profile" | "bank" | "agreement" | "done" {
  if (role !== "owner") return "done";
  if (!p.area && p.kind === "centre") return "profile";
  if (!p.bankCode) return "bank";
  if (!p.agreedAt) return "agreement";
  return "done";
}

/** POST /partner/accept { token } — the signed-in person takes up a setup link. */
partnerRoutes.post("/accept", async (c) => {
  const user = c.get("user");
  const { token } = parse(z.object({ token: z.string().min(10).max(64) }), await c.req.json());
  const [invite] = await db.select().from(partnerInvites).where(eq(partnerInvites.token, token));
  if (!invite) fail(404, "This setup link isn't valid. Ask IntelQA for a new one.");
  if (invite.usedAt) fail(410, "This setup link has already been used. Sign in with the account that used it.");
  if (invite.expiresAt < new Date()) fail(410, "This setup link has expired. Ask IntelQA for a new one.");
  if (invite.email && user.email && invite.email !== user.email.toLowerCase()) {
    fail(403, `This link was sent to ${invite.email}. Sign in with that email to use it.`);
  }
  const current = await membershipOf(user.id);
  if (current && current.partner.id !== invite.partnerId) fail(409, `You're already part of ${current.partner.name} on IntelQA.`);

  await db.transaction(async (tx) => {
    const [used] = await tx.update(partnerInvites).set({ usedAt: new Date() }).where(and(eq(partnerInvites.id, invite.id), isNull(partnerInvites.usedAt))).returning({ id: partnerInvites.id });
    if (!used) fail(410, "This setup link has already been used.");
    if (!current) await tx.insert(partnerMembers).values({ partnerId: invite.partnerId, userId: user.id, role: invite.role, stages: invite.stages });
    if (invite.role === "owner") {
      await tx.update(partners).set({ status: "setting_up" }).where(and(eq(partners.id, invite.partnerId), eq(partners.status, "invited")));
    }
  });
  const [p] = await db.select().from(partners).where(eq(partners.id, invite.partnerId));
  const role = current?.member.role ?? invite.role;
  return c.json({ partnerId: p.id, kind: p.kind, role, next: nextStep(p, role) });
});

/* ───────────── Profile, bank, agreement ───────────── */

const ProfileBody = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  area: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  stages: z.array(z.string().trim().min(2).max(60)).max(12).optional(),
  logo: z.string().max(2_800_000).optional(),
  institutionId: z.string().uuid().optional(),
  social: z.string().trim().max(120).optional(),
  /** Ambassadors: their own student profile (they're students too). */
  departmentId: z.string().uuid().optional(),
  level: z.number().int().min(100).max(700).optional(),
});

/** Turns a data: URL from the logo picker into a stored image. */
async function saveLogo(partnerId: string, dataUrl: string) {
  const m = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!m) fail(422, "Use a PNG, JPG or WebP picture for the logo");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > 2 * 1024 * 1024) fail(422, "Use a logo under 2 MB");
  const key = `partners/${partnerId}/logo-${Date.now()}.${m[1].split("/")[1]}`;
  await putObject(env.STORAGE_BUCKET_IMAGES, key, bytes, m[1]);
  return publicImageUrl(key);
}

function partnerOut(p: PartnerRow) {
  return {
    id: p.id,
    kind: p.kind,
    name: p.name,
    code: p.code,
    link: partnerLink(p.code),
    logoUrl: p.logoUrl,
    initials: initials(p.name),
    status: p.status,
    area: p.area,
    phone: p.phone,
    social: p.social,
    stages: p.stages,
    institutionId: p.institutionId,
    commissionNaira: p.commissionNaira,
    bank: p.bankCode ? { bankName: p.bankName, last4: p.accountLast4, accountName: p.accountName } : null,
    agreedAt: p.agreedAt,
  };
}

async function updateStudentProfile(userId: string, departmentId?: string, level?: number) {
  const patch: Partial<typeof users.$inferInsert> = {};
  if (departmentId) {
    const [d] = await db
      .select({ id: schema.departments.id, institutionId: schema.faculties.institutionId })
      .from(schema.departments)
      .innerJoin(schema.faculties, eq(schema.faculties.id, schema.departments.facultyId))
      .where(eq(schema.departments.id, departmentId));
    if (!d) fail(422, "Unknown department");
    Object.assign(patch, { departmentId: d.id, institutionId: d.institutionId });
  }
  if (level) patch.level = level;
  await db.update(users).set(patch).where(eq(users.id, userId));
}

/** PATCH /partner/profile — the owner's details: name, area, levels taught, logo. */
partnerRoutes.patch("/profile", owner, async (c) => {
  const p = c.get("partner");
  const { logo, departmentId, level, ...body } = parse(ProfileBody, await c.req.json());
  if (departmentId || level) await updateStudentProfile(c.get("user").id, departmentId, level);
  const patch: Partial<typeof partners.$inferInsert> = { ...body };
  if (logo) patch.logoUrl = await saveLogo(p.id, logo);
  const [row] = Object.keys(patch).length ? await db.update(partners).set(patch).where(eq(partners.id, p.id)).returning() : [p];
  return c.json(partnerOut(row));
});

/** GET /partner/banks — banks Paystack can pay into. */
partnerRoutes.get("/banks", owner, async (c) => c.json(await listBanks()));

const BankBody = z.object({
  bankCode: z.string().trim().min(3).max(10),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Account numbers have 10 digits"),
  /** What the owner saw on screen. The bank's own answer is what's saved. */
  accountName: z.string().trim().max(120).optional(),
});

/** GET /partner/bank — the payout account, and a change waiting for IntelQA if there is one. */
partnerRoutes.get("/bank", owner, async (c) => {
  const p = c.get("partner");
  const [pending] = await db.select().from(partnerBankChanges).where(and(eq(partnerBankChanges.partnerId, p.id), eq(partnerBankChanges.status, "pending")));
  return c.json({ bankName: p.bankName, last4: p.accountLast4, accountName: p.accountName, pending: pending ? { bankName: pending.bankName, at: pending.createdAt } : null });
});

/** POST /partner/bank/resolve — the name on the account, so the owner can check it's theirs. */
partnerRoutes.post("/bank/resolve", owner, async (c) => {
  const body = parse(BankBody.omit({ accountName: true }), await c.req.json());
  return c.json({ accountName: await resolveAccount(body.bankCode, body.accountNumber) });
});

/**
 * Before going live the owner sets the account straight away (it becomes the Paystack subaccount).
 * After that a change waits for an IntelQA admin, so a stolen login can't send payouts elsewhere.
 */
async function requestBankChange(p: PartnerRow, userId: string, body: z.infer<typeof BankBody> & { accountName: string }) {
  const name = (await bankName(body.bankCode)) ?? "Bank";
  await db.update(partnerBankChanges).set({ status: "rejected", decidedAt: new Date() }).where(and(eq(partnerBankChanges.partnerId, p.id), eq(partnerBankChanges.status, "pending")));
  await db.insert(partnerBankChanges).values({ partnerId: p.id, bankName: name, bankCode: body.bankCode, accountNumber: body.accountNumber, accountName: body.accountName, requestedBy: userId });
  return { status: "pending" as const };
}

/** POST /partner/bank — saves the payout account. */
partnerRoutes.post("/bank", owner, async (c) => {
  const p = c.get("partner");
  const body = parse(BankBody, await c.req.json());
  const resolved = await resolveAccount(body.bankCode, body.accountNumber);
  if (p.status === "live" || p.status === "paused") return c.json(await requestBankChange(p, c.get("user").id, { ...body, accountName: resolved }));
  const subaccount = await upsertSubaccount({ name: p.name, contactEmail: p.contactEmail, subaccount: p.paystackSubaccount }, body);
  await db
    .update(partners)
    .set({ paystackSubaccount: subaccount, bankCode: body.bankCode, bankName: await bankName(body.bankCode), accountLast4: body.accountNumber.slice(-4), accountName: resolved })
    .where(eq(partners.id, p.id));
  return c.json({ status: "saved" });
});

/** POST /partner/bank-change — once live: a new account, waiting for an admin. */
partnerRoutes.post("/bank-change", owner, async (c) => {
  const p = c.get("partner");
  if (p.status !== "live" && p.status !== "paused") fail(409, "You can still change the account yourself in setup.");
  const body = parse(BankBody, await c.req.json());
  const resolved = await resolveAccount(body.bankCode, body.accountNumber);
  return c.json(await requestBankChange(p, c.get("user").id, { ...body, accountName: resolved }), 201);
});

/** POST /partner/agree — the owner accepts the partner terms; the link starts working. */
partnerRoutes.post("/agree", owner, async (c) => {
  const p = c.get("partner");
  if (!p.bankCode) fail(409, `Add the bank account your ${naira(p.commissionNaira)} payments go to first.`);
  const status = p.status === "paused" ? "paused" : "live";
  await db.update(partners).set({ agreedAt: p.agreedAt ?? new Date(), status }).where(eq(partners.id, p.id));
  return c.json({ status, code: p.code, link: partnerLink(p.code) });
});

/* ───────────── Students ───────────── */

type StudentRow = { u: typeof users.$inferSelect; stage: string | null; premium: boolean; paid: boolean; papers: number };

/** The partner's students, limited to a tutor's levels. */
async function studentsOf(p: PartnerRow, m: PartnerMember): Promise<StudentRow[]> {
  const rows = await db
    .select({
      u: users,
      papers: sql<number>`(select count(*)::int from ${userCourses} uc where uc.user_id = "users"."id")`,
      premium: sql<boolean>`exists (select 1 from ${premiumGrants} g where g.user_id = "users"."id" and g.revoked_at is null and g.until > now())`,
      paid: sql<boolean>`exists (select 1 from ${payments} x where x.user_id = "users"."id" and x.status = 'paid')`,
    })
    .from(users)
    .where(eq(users.partnerId, p.id))
    .orderBy(desc(users.partnerAt));
  const insts = await institutionsById(rows.map((r) => r.u.institutionId));
  const all = rows.map((r) => ({ ...r, stage: stageLabel(r.u, r.u.institutionId ? insts.get(r.u.institutionId) : null) }));
  return m.role === "tutor" && m.stages.length ? all.filter((r) => r.stage && m.stages.includes(r.stage)) : all;
}

const nameOf = (u: typeof users.$inferSelect) => u.displayName ?? ([u.firstName, u.surname].filter(Boolean).join(" ") || "Student");

/** Why a sharing student needs a look, or null. */
function attentionReason(s: { tests: number; average: number | null; trend: string; lastActive: Date | null }) {
  if (!s.lastActive || Date.now() - s.lastActive.getTime() > 7 * 864e5) return "No practice in 7 days";
  if (s.average != null && s.tests >= 3 && s.average < 50) return `Averaging ${s.average}%`;
  if (s.trend === "down") return "Scores dropping";
  return null;
}

async function centreList(p: PartnerRow, m: PartnerMember) {
  const rows = await studentsOf(p, m);
  const sharing = rows.filter((r) => r.u.shareScores === true);
  const sums = await scorecardSummaries(sharing.map((r) => r.u.id));
  return rows.map((r) => {
    const s = r.u.shareScores === true ? sums.get(r.u.id) : undefined;
    return {
      id: r.u.id,
      name: nameOf(r.u),
      stage: r.stage,
      papers: s ? r.papers : null,
      tests: s?.tests ?? null,
      average: s?.average ?? null,
      trend: s?.trend ?? null,
      trendPoints: s?.trendPoints ?? null,
      weakest: s?.weakest ?? null,
      lastActive: s?.lastActive ?? null,
      premium: r.premium,
      sharing: r.u.shareScores === true,
      joinedAt: r.u.partnerAt,
      attention: s ? attentionReason(s) : null,
    };
  });
}

/** Start of this month in Lagos: partners are shown earnings by calendar month. */
function cycleStart() {
  const now = new Date(Date.now() + 3600_000);
  return { at: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 3600_000), label: now.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) };
}

async function earnedSince(partnerId: string, since?: Date) {
  const [r] = await db
    .select({ n: sql<number>`coalesce(sum(${commissions.amountNaira}), 0)::int` })
    .from(commissions)
    .where(and(eq(commissions.partnerId, partnerId), eq(commissions.status, "paid"), since ? gte(commissions.createdAt, since) : undefined));
  return Number(r.n);
}

function mostCommon(xs: (string | null)[]) {
  const counts = new Map<string, number>();
  for (const x of xs) if (x) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Topics across a group of students, weakest first: what to cover next in class. */
async function classTopics(userIds: string[]) {
  const rows = await db.execute<{ name: string; students: number; answered: number; correct: number }>(sql`
    select t.name, count(distinct a.user_id)::int as students, count(*)::int as answered, count(*) filter (where aa.correct)::int as correct
    from attempt_answers aa join attempts a on a.id = aa.attempt_id
    join questions q on q.id = aa.question_id join topics t on t.id = q.topic_id
    where a.user_id in (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`, `)}) and aa.chosen_option is not null
    group by t.id, t.name
    having count(*) >= 5
  `);
  return Array.from(rows)
    .map((r) => ({ name: r.name, students: Number(r.students), pct: Math.round((Number(r.correct) / Number(r.answered)) * 100) }))
    .sort((a, b) => a.pct - b.pct);
}

const WEEKS = 8;

/** Tests finished each week by these students, oldest first; the last entry is this week. */
async function weeklyTests(userIds: string[]) {
  const start = new Date(lagosWeekStart().getTime() - (WEEKS - 1) * 7 * 864e5);
  const rows = userIds.length
    ? await db.execute<{ w: number; n: number }>(sql`
        select floor(extract(epoch from (submitted_at - ${start.toISOString()}::timestamptz)) / 604800)::int as w, count(*)::int as n
        from attempts where user_id in (${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`, `)})
          and submitted_at >= ${start.toISOString()}::timestamptz
        group by 1`)
    : [];
  const by = new Map(Array.from(rows).map((r) => [Number(r.w), Number(r.n)]));
  return Array.from({ length: WEEKS }, (_, i) => ({ label: `W${i + 1}`, tests: by.get(i) ?? 0 }));
}

/** "ICAN, May 2027 diet. 19 weeks left." for a centre whose main body has a diet ahead. */
async function centreSubtitle(p: PartnerRow) {
  if (!p.institutionId) return null;
  const [diet] = await upcomingDiets(p.institutionId);
  if (!diet) return null;
  const insts = await institutionsById([p.institutionId]);
  const weeks = diet.weeksAway;
  return `${insts.get(p.institutionId)?.shortCode ?? ""}, ${diet.name}. ${weeks} week${weeks === 1 ? "" : "s"} left.`.replace(/^, /, "");
}

/** GET /partner/overview — the dashboard's first screen. */
partnerRoutes.get("/overview", member, async (c) => {
  const p = c.get("partner");
  const m = c.get("member");
  const ambassador = p.kind === "ambassador";
  const list = ambassador ? null : await centreList(p, m);
  const raw = ambassador ? await studentsOf(p, m) : null;
  const signedUp = list?.length ?? raw!.length;
  const paying = list ? list.filter((s) => s.premium).length : raw!.filter((s) => s.premium).length;
  const attention = (list ?? []).filter((s) => s.attention).map((s) => ({ id: s.id, name: s.name, reason: s.attention! }));
  const recent = (list ?? raw!.map((r) => ({ id: r.u.id, name: firstNameOf(r.u), joinedAt: r.u.partnerAt })))
    .slice(0, 5)
    .map((s) => ({ id: s.id, name: ambassador ? s.name.split(" ")[0] : s.name, at: s.joinedAt }));
  const showMoney = m.role === "owner";
  const sharingIds = (list ?? []).filter((s) => s.sharing).map((s) => s.id);
  const mainStage = mostCommon((list ?? []).filter((s) => s.sharing).map((s) => s.stage));
  const mainIds = (list ?? []).filter((s) => s.sharing && s.stage === mainStage).map((s) => s.id);
  const weak = mainIds.length ? await classTopics(mainIds) : [];
  const weakest = weak.find((t) => t.students >= 2) ?? weak[0];
  return c.json({
    partner: {
      id: p.id,
      kind: p.kind,
      name: p.name,
      code: p.code,
      link: partnerLink(p.code),
      logoUrl: p.logoUrl,
      initials: initials(p.name),
      status: p.status,
      area: p.area,
      commissionNaira: p.commissionNaira,
      phone: p.phone,
      stages: p.stages,
      pausedReason: p.pausedReason,
      cycleWord: ambassador ? "semester" : "diet",
    },
    me: { role: m.role, name: c.get("user").displayName, stages: m.stages },
    subtitle: ambassador ? null : await centreSubtitle(p),
    focus: weakest && mainStage ? { topic: weakest.name, stage: mainStage, students: weakest.students, average: weakest.pct, lowest: true } : null,
    weakTopics: mainStage && weak.length ? { stage: mainStage, topics: weak.slice(0, 5).map((t) => ({ name: t.name, pct: t.pct })) } : null,
    weekly: ambassador ? [] : await weeklyTests(sharingIds),
    counts: {
      signedUp,
      paying,
      earnedThisCycle: showMoney ? await earnedSince(p.id, cycleStart().at) : null,
      earnedAllTime: showMoney ? await earnedSince(p.id) : null,
      needAttention: attention.length,
    },
    attention,
    recent,
  });
});

const ListQuery = z.object({ stage: z.string().max(60).optional(), q: z.string().max(60).optional(), attention: z.string().optional() });

/** GET /partner/students — centres: the list with scores for those sharing; ambassadors: first names and paid or not. */
partnerRoutes.get("/students", member, async (c) => {
  const p = c.get("partner");
  const m = c.get("member");
  const q = parse(ListQuery, c.req.query());
  if (p.kind === "ambassador") {
    const rows = await studentsOf(p, m);
    return c.json({ students: rows.map((r) => ({ id: r.u.id, firstName: firstNameOf(r.u), joinedAt: r.u.partnerAt, paid: r.paid })) });
  }
  const all = await centreList(p, m);
  const stages = [...all.reduce((acc, s) => acc.set(s.stage ?? "Other", (acc.get(s.stage ?? "Other") ?? 0) + 1), new Map<string, number>())].map(([name, count]) => ({ name, count }));
  const needle = q.q?.trim().toLowerCase();
  const students = all
    .filter((s) => !q.stage || s.stage === q.stage)
    .filter((s) => !needle || s.name.toLowerCase().includes(needle))
    .filter((s) => !q.attention || !!s.attention);
  return c.json({ stages, students });
});

/** A centre's own student who agreed to share. Ambassadors never see scores. */
async function sharedStudent(p: PartnerRow, m: PartnerMember, studentId: string) {
  if (p.kind !== "centre") fail(403, "Ambassadors don't see students' scores.");
  const mine = (await studentsOf(p, m)).find((r) => r.u.id === studentId);
  if (!mine) fail(404, "Student not found");
  if (mine.u.shareScores !== true) fail(403, `${firstNameOf(mine.u)} hasn't chosen to share their scores with you.`);
  return mine;
}

partnerRoutes.get("/students/:id/scorecard", member, async (c) => {
  await sharedStudent(c.get("partner"), c.get("member"), c.req.param("id"));
  return c.json(await scorecard(c.req.param("id")));
});

partnerRoutes.get("/students/:id/attempts/:attemptId", member, async (c) => {
  await sharedStudent(c.get("partner"), c.get("member"), c.req.param("id"));
  return c.json(await attemptDetail(c.req.param("id"), c.req.param("attemptId")));
});

/* ───────────── Earnings ───────────── */

/** GET /partner/earnings — every ₦500, newest first. */
partnerRoutes.get("/earnings", owner, async (c) => {
  const p = c.get("partner");
  const cycle = cycleStart();
  const rows = await db
    .select({ k: commissions, u: users, paid: payments.amountNaira, plan: premiumPlans })
    .from(commissions)
    .innerJoin(users, eq(users.id, commissions.userId))
    .innerJoin(payments, eq(payments.id, commissions.paymentId))
    .innerJoin(premiumPlans, eq(premiumPlans.id, payments.planId))
    .where(eq(commissions.partnerId, p.id))
    .orderBy(desc(commissions.createdAt))
    .limit(500);
  return c.json({
    cycle: { label: cycle.label, totalNaira: await earnedSince(p.id, cycle.at) },
    allTimeNaira: await earnedSince(p.id),
    accountLast4: p.accountLast4,
    bankName: p.bankName,
    accountName: p.accountName,
    rows: rows.map((r) => ({ id: r.k.id, at: r.k.createdAt, firstName: firstNameOf(r.u), paidNaira: r.paid, commissionNaira: r.k.amountNaira, status: r.k.status, paidFor: planLabel(r.plan) })),
  });
});

/* ───────────── Notes ───────────── */

/** Papers a centre can upload notes for: its main body's papers, limited to the levels it teaches. Ambassadors use their own courses. */
async function uploadableCourses(p: PartnerRow) {
  if (p.kind !== "centre" || !p.institutionId) return [];
  const insts = await institutionsById([p.institutionId]);
  const short = insts.get(p.institutionId)?.shortCode ?? "";
  const rows = await db
    .select({ id: courses.id, code: courses.code, title: courses.title, stage: courses.stage })
    .from(courses)
    .where(and(eq(courses.institutionId, p.institutionId), eq(courses.status, "live")))
    .orderBy(asc(courses.level), asc(courses.title));
  return p.stages.length ? rows.filter((r) => !r.stage || p.stages.includes(`${short} ${r.stage}`)) : rows;
}

partnerRoutes.get("/notes", member, async (c) => {
  const p = c.get("partner");
  const rows = await db
    .select({ d: cardDecks, code: courses.code, n: sql<number>`(select count(*)::int from ${cards} k where k.deck_id = ${cardDecks.id})` })
    .from(cardDecks)
    .innerJoin(courses, eq(courses.id, cardDecks.courseId))
    .where(eq(cardDecks.partnerId, p.id))
    .orderBy(desc(cardDecks.createdAt));
  return c.json({
    notes: rows.map((r) => ({ id: r.d.id, title: r.d.title, course: r.code, status: r.d.reviewStatus ?? r.d.status, cards: r.n, comment: r.d.adminComment, at: r.d.createdAt })),
    courses: await uploadableCourses(p),
  });
});

/** POST /partner/notes — multipart: files[], courseId, title, rights=true. Cards are made, then an admin reviews them. */
partnerRoutes.post("/notes", member, async (c) => {
  const p = c.get("partner");
  const user = c.get("user");
  const body = await c.req.parseBody({ all: true });
  const fields = parse(
    z.object({ courseId: z.string().uuid(), title: z.string().trim().min(3).max(100), rights: z.enum(["true", "1", "on"], { message: "Confirm you have the right to share these notes" }) }),
    body,
  );
  const [course] = await db.select({ id: courses.id, code: courses.code }).from(courses).where(eq(courses.id, fields.courseId));
  if (!course) fail(404, "Course not found");
  const files = formFiles(body);
  checkFiles(files);
  const [deck] = await db
    .insert(cardDecks)
    .values({ courseId: course.id, title: fields.title, createdBy: user.id, status: "processing", source: p.kind, partnerId: p.id, reviewStatus: "processing", rightsConfirmed: true })
    .returning();
  try {
    const stored = await store(`cards/${deck.id}`, files, "file");
    await db.update(cardDecks).set({ files: stored }).where(eq(cardDecks.id, deck.id));
  } catch (e) {
    await db.delete(cardDecks).where(eq(cardDecks.id, deck.id));
    throw e;
  }
  startCardMaking(deck.id);
  return c.json({ id: deck.id, title: deck.title, course: course.code, status: "processing", cards: 0, comment: null, at: deck.createdAt }, 202);
});

/* ───────────── Staff ───────────── */

partnerRoutes.get("/staff", owner, async (c) => {
  const p = c.get("partner");
  const members = await db
    .select({ m: partnerMembers, name: users.displayName, email: users.email })
    .from(partnerMembers)
    .innerJoin(users, eq(users.id, partnerMembers.userId))
    .where(eq(partnerMembers.partnerId, p.id))
    .orderBy(asc(partnerMembers.createdAt));
  const invites = await db
    .select()
    .from(partnerInvites)
    .where(and(eq(partnerInvites.partnerId, p.id), eq(partnerInvites.role, "tutor"), isNull(partnerInvites.usedAt), gt(partnerInvites.expiresAt, new Date())))
    .orderBy(desc(partnerInvites.createdAt));
  return c.json({
    members: members.map((r) => ({ id: r.m.id, name: r.name, email: r.email, role: r.m.role, stages: r.m.stages, lastSeen: r.m.lastSeenAt })),
    invites: invites.map((i) => ({ id: i.id, email: i.email, stages: i.stages, expiresAt: i.expiresAt, link: inviteLink(i.token) })),
  });
});

/** POST /partner/staff/invite { email, stages } — emails the tutor their setup link, and returns it in case the email doesn't arrive. */
partnerRoutes.post("/staff/invite", owner, async (c) => {
  const p = c.get("partner");
  if (p.kind !== "centre") fail(403, "Only centres have tutors.");
  const body = parse(z.object({ email: z.string().trim().email(), stages: z.array(z.string().trim().min(2).max(60)).max(12).default([]) }), await c.req.json());
  const token = await createInvite({ partnerId: p.id, email: body.email, role: "tutor", stages: body.stages, createdBy: c.get("user").id });
  const [me] = await db.select({ first: users.firstName, surname: users.surname }).from(users).where(eq(users.id, c.get("user").id));
  const inviter = [me?.first, me?.surname].filter(Boolean).join(" ") || p.name;
  const emailed = await sendMail(
    partnerInviteMail({ to: body.email, inviter, kind: "centre", role: "tutor", partnerName: p.name, url: inviteLink(token), days: INVITE_DAYS }),
  ).catch(() => false);
  return c.json({ link: inviteLink(token), emailed }, 201);
});

partnerRoutes.delete("/staff/invites/:id", owner, async (c) => {
  await db.delete(partnerInvites).where(and(eq(partnerInvites.id, c.req.param("id")), eq(partnerInvites.partnerId, c.get("partner").id)));
  return c.json({ ok: true });
});

/** PATCH /partner/staff/:id { stages } — which levels a tutor looks after. */
partnerRoutes.patch("/staff/:id", owner, async (c) => {
  const p = c.get("partner");
  const { stages } = parse(z.object({ stages: z.array(z.string().trim().min(2).max(60)).max(12) }), await c.req.json());
  const [m] = await db.update(partnerMembers).set({ stages }).where(and(eq(partnerMembers.id, c.req.param("id")), eq(partnerMembers.partnerId, p.id))).returning();
  if (!m) fail(404, "Not found");
  return c.json({ id: m.id, role: m.role, stages: m.stages });
});

partnerRoutes.delete("/staff/:id", owner, async (c) => {
  const p = c.get("partner");
  const [m] = await db.select().from(partnerMembers).where(and(eq(partnerMembers.id, c.req.param("id")), eq(partnerMembers.partnerId, p.id)));
  if (!m) fail(404, "Not found");
  if (m.role === "owner") fail(409, "The owner can't be removed. Ask IntelQA to hand the centre to someone else.");
  await db.delete(partnerMembers).where(eq(partnerMembers.id, m.id));
  return c.json({ ok: true });
});

/* ───────────── Sharing ───────────── */

function shareMessage(p: PartnerRow) {
  const link = partnerLink(p.code);
  return p.kind === "centre"
    ? `Practise past questions for your exams on IntelQA with ${p.name}. Timed tests, every answer explained, and we can follow your progress. Join here: ${link}`
    : `I use IntelQA to practise past questions: timed tests and every answer explained. Join with my link: ${link}`;
}

partnerRoutes.get("/share", member, async (c) => {
  const p = c.get("partner");
  const [stats] = await db
    .select({
      signedUp: sql<number>`count(*)::int`,
      paid: sql<number>`count(*) filter (where exists (select 1 from ${payments} x where x.user_id = "users"."id" and x.status = 'paid'))::int`,
    })
    .from(users)
    .where(eq(users.partnerId, p.id));
  return c.json({
    link: partnerLink(p.code),
    code: p.code,
    message: shareMessage(p),
    posterUrl: "/api/partner/poster",
    stats: { opened: p.linkOpens, signedUp: Number(stats.signedUp), paid: Number(stats.paid) },
  });
});

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/** GET /partner/poster — an A4 page to print and pin up: the name, the code and a QR code of the link. */
partnerRoutes.get("/poster", member, async (c) => {
  const p = c.get("partner");
  const link = partnerLink(p.code);
  const qr = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0B1B3A", light: "#FFFFFF" } });
  const line = p.kind === "centre" ? `Practise with ${esc(p.name)} on IntelQA` : "Practise past questions on IntelQA";
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(p.name)} · IntelQA poster</title>
<style>
@page { size: A4; margin: 0 }
* { box-sizing: border-box }
body { margin: 0; font-family: Onest, system-ui, sans-serif; color: #0B1B3A }
.page { width: 210mm; height: 297mm; padding: 22mm 20mm; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10mm }
h1 { font-size: 34pt; line-height: 1.05; margin: 0; font-weight: 800; letter-spacing: -0.02em }
p { font-size: 15pt; margin: 0; color: #3A4A66 }
.qr { width: 120mm; height: 120mm } .qr svg { width: 100%; height: 100% }
.code { font-size: 26pt; font-weight: 800; letter-spacing: 0.08em; border: 2px solid #0B1B3A; border-radius: 6mm; padding: 4mm 10mm }
.link { font-size: 13pt; color: #3A4A66 } .foot { margin-top: auto; font-size: 11pt; color: #6B7A93 }
</style></head>
<body><div class="page">
<h1>${line}</h1>
<p>Timed past-question tests, every answer explained.</p>
<div class="qr">${qr}</div>
<p>Scan with your phone camera, or enter the code</p>
<div class="code">${esc(p.code)}</div>
<div class="link">${esc(link)}</div>
<div class="foot">IntelQA · ${esc(p.name)}${p.area ? ` · ${esc(p.area)}` : ""}</div>
</div></body></html>`;
  return c.html(html);
});

/** GET /partner/profile — the partner's details for the settings screens. */
partnerRoutes.get("/profile", member, async (c) => {
  const p = c.get("partner");
  const [pending] = await db.select().from(partnerBankChanges).where(and(eq(partnerBankChanges.partnerId, p.id), eq(partnerBankChanges.status, "pending")));
  const insts = await institutionsById([p.institutionId]);
  return c.json({
    ...partnerOut(p),
    institution: p.institutionId ? (insts.get(p.institutionId)?.shortCode ?? null) : null,
    pendingBankChange: pending ? { bankName: pending.bankName, last4: pending.accountNumber.slice(-4), at: pending.createdAt } : null,
    commissionText: `${naira(p.commissionNaira)} per Premium payment`,
    me: { role: c.get("member").role },
  });
});

