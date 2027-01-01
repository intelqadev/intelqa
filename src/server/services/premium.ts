import { and, asc, desc, eq, gt, gte, inArray, isNull, max, ne, or, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { env } from "../env";
import { fail } from "../lib/http";
import { lagosDate, startOfLagosDay } from "../lib/time";
import { FREE } from "@/shared/game";
import type { User } from "../types";
import { effectiveStatus } from "./quizzes";

const { premiumSettings, premiumPlans, premiumGrants, attempts, quizzes, courses } = schema;

/**
 * Free and Premium. Every paid feature asks this file; nothing else decides who gets what.
 * Until a super admin switches the limits on, everyone has everything.
 */
export type Access = {
  /** Everything is unlocked for this person right now, for whatever reason. */
  full: boolean;
  /** Last moment of the Premium they paid for or were given. Null for free students and admins. */
  until: Date | null;
  limitsOn: boolean;
};

export async function limitsOn() {
  const [s] = await db.select({ on: premiumSettings.limitsOn }).from(premiumSettings).where(eq(premiumSettings.id, 1));
  return s?.on ?? false;
}

const activeGrant = () => and(isNull(premiumGrants.revokedAt), gt(premiumGrants.until, new Date()));

export async function accessOf(user: Pick<User, "id" | "role">): Promise<Access> {
  const [on, [grant]] = await Promise.all([
    limitsOn(),
    db.select({ until: max(premiumGrants.until) }).from(premiumGrants).where(and(eq(premiumGrants.userId, user.id), activeGrant())),
  ]);
  const until = grant?.until ?? null;
  // Admins check the app as a Premium student would see it.
  return { full: !on || !!until || user.role !== "student", until, limitsOn: on };
}

/** Of these students, the ones who have every feature now. Used to pick who hears about Premium content. */
export async function withFullAccess(userIds: string[]) {
  if (!userIds.length || !(await limitsOn())) return userIds;
  const rows = await db.selectDistinct({ id: premiumGrants.userId }).from(premiumGrants).where(and(inArray(premiumGrants.userId, userIds), activeGrant()));
  return rows.map((r) => r.id);
}

/** 402 tells the app to open the Premium sheet, with this message as the reason. */
export async function requirePremium(user: User, message: string) {
  if (!(await accessOf(user)).full) fail(402, message);
}

export async function drillsLeftToday(userId: string) {
  const used = await db.$count(attempts, and(eq(attempts.userId, userId), eq(attempts.mode, "drill"), eq(attempts.offline, false), gte(attempts.startedAt, startOfLagosDay())));
  return Math.max(0, FREE.drillsPerDay - used);
}

/** Course IDs where every mode is free (no Premium check, no drill limit). */
export async function freeTrialCourseIds(courseIds: string[]): Promise<Set<string>> {
  if (!courseIds.length) return new Set();
  const rows = await db.select({ id: courses.id }).from(courses).where(and(inArray(courses.id, courseIds), eq(courses.freeTrial, true)));
  return new Set(rows.map((r) => r.id));
}

/** The free quiz in each course: the first one published that's still open, plus every quiz in free-trial courses. */
export async function freeQuizIds(courseIds: string[]): Promise<Set<string>> {
  if (!courseIds.length) return new Set();
  const [allQuizzes, ftSet] = await Promise.all([
    db.select().from(quizzes).where(and(inArray(quizzes.courseId, courseIds), ne(quizzes.status, "draft"))).orderBy(asc(quizzes.publishedAt), asc(quizzes.title), asc(quizzes.id)),
    freeTrialCourseIds(courseIds),
  ]);
  const ids = new Set<string>();
  const first = new Map<string, string>();
  for (const q of allQuizzes) {
    if (ftSet.has(q.courseId)) ids.add(q.id);
    else if (!first.has(q.courseId) && effectiveStatus(q) === "live") first.set(q.courseId, q.id);
  }
  for (const id of first.values()) ids.add(id);
  return ids;
}

/** Whether a finished session's explanations are open: the daily quiz, the course's free quiz, or Premium. */
export async function explanationsOpen(user: User, a: { mode: string; quizId: string | null; courseId: string }) {
  if (a.mode === "daily") return true;
  if ((await accessOf(user)).full) return true;
  return !!a.quizId && (await freeQuizIds([a.courseId])).has(a.quizId);
}

/** The Premium part of GET /me, with the plan on sale to this student. */
export async function premiumSummary(user: User) {
  const [a, plan] = await Promise.all([accessOf(user), planFor(user)]);
  return {
    full: a.full,
    until: a.until,
    limitsOn: a.limitsOn,
    drillsLeft: a.full ? null : await drillsLeftToday(user.id),
    plan: plan ? { id: plan.id, label: planLabel(plan), priceNaira: plan.priceNaira, endsOn: plan.endsOn } : null,
  };
}

export const planLabel = (p: { label: string | null; name: string }) => p.label || p.name;

/* ── Semesters on sale ── */

/** Access runs to the end of the semester's last day in Lagos. */
export const planEnd = (p: { endsOn: string }) => new Date(`${p.endsOn}T23:59:59+01:00`);

/** Any plan on sale. The launch switch needs one, or students would hit limits with nothing to buy. */
export async function planOnSale() {
  const [p] = await db
    .select()
    .from(premiumPlans)
    .where(and(eq(premiumPlans.onSale, true), gte(premiumPlans.endsOn, lagosDate())))
    .orderBy(desc(premiumPlans.createdAt))
    .limit(1);
  return p ?? null;
}

type PlanScope = { path: "university" | "jamb" | "professional"; institutionId: string | null };

/** Which plans a student is shown: their path, and on the professional path their exam body. Students from before paths are university students. */
export const planScopeOf = (user: Pick<User, "path" | "institutionId">): PlanScope => ({ path: user.path ?? "university", institutionId: user.institutionId });

const inScope = (scope: PlanScope) =>
  and(
    eq(premiumPlans.path, scope.path),
    scope.institutionId ? or(isNull(premiumPlans.institutionId), eq(premiumPlans.institutionId, scope.institutionId)) : isNull(premiumPlans.institutionId),
  );

/** The plan on sale to this student. A plan for their own exam body beats a path-wide one. */
export async function planFor(user: Pick<User, "path" | "institutionId">) {
  const scope = planScopeOf(user);
  const [p] = await db
    .select()
    .from(premiumPlans)
    .where(and(eq(premiumPlans.onSale, true), gte(premiumPlans.endsOn, lagosDate()), inScope(scope)))
    .orderBy(sql`${premiumPlans.institutionId} is null`, desc(premiumPlans.createdAt))
    .limit(1);
  return p ?? null;
}

/** Plans on the student's path that run past a date: what they can renew into. */
export async function plansAfter(user: Pick<User, "path" | "institutionId">, after: Date) {
  const rows = await db
    .select()
    .from(premiumPlans)
    .where(and(eq(premiumPlans.onSale, true), gte(premiumPlans.endsOn, lagosDate()), inScope(planScopeOf(user))))
    .orderBy(asc(premiumPlans.endsOn));
  // A student whose university (or body) has its own plans renews into those, not the general ones.
  const later = rows.filter((p) => planEnd(p) > after);
  const own = later.some((p) => p.institutionId);
  return later.filter((p) => !own || p.institutionId);
}

/** Payments need a Paystack key; a semester on sale isn't enough. */
export const paymentsReady = () => !!env.PAYSTACK_SECRET_KEY;

/** Takes the other plans for the same students off sale, so each student only ever sees one price. */
export async function putOnSale(planId: string, onSale: boolean) {
  if (!onSale) {
    await db.update(premiumPlans).set({ onSale: false }).where(eq(premiumPlans.id, planId));
    return;
  }
  const [plan] = await db.select().from(premiumPlans).where(eq(premiumPlans.id, planId));
  if (!plan) return;
  const same = and(eq(premiumPlans.path, plan.path), plan.institutionId ? eq(premiumPlans.institutionId, plan.institutionId) : isNull(premiumPlans.institutionId));
  await db.update(premiumPlans).set({ onSale: sql`${premiumPlans.id} = ${planId}` }).where(same);
}
