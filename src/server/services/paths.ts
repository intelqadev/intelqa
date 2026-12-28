/**
 * The three paths a student can prepare on: a university, JAMB (UTME) or a professional exam (ICAN, CIPM…).
 * All three reuse the catalogue: JAMB subjects and professional papers are courses, so practice, ranks
 * and cards work the same everywhere. This file checks a setup or a path switch and writes it.
 */
import { z } from "zod";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail } from "../lib/http";
import { lagosDate } from "../lib/time";
import { daysUntil, monthYear } from "../lib/names";
import type { User } from "../types";

const { institutions, faculties, departments, courses, examDiets, userCourses, users } = schema;

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2027-04-24");
const names = { firstName: z.string().trim().min(2).max(40).optional(), surname: z.string().trim().min(2).max(40).optional() };
const partner = { partnerCode: z.string().trim().min(2).max(30).optional(), partnerSource: z.enum(["link", "code"]).optional(), shareScores: z.boolean().optional() };

export const PathBody = z.discriminatedUnion("path", [
  z.object({
    path: z.literal("university"),
    institutionId: z.string().uuid(),
    departmentId: z.string().uuid(),
    level: z.number().int().min(100).max(700),
    courseIds: z.array(z.string().uuid()).min(1, "Pick at least one course").max(20),
    ...names,
    ...partner,
  }),
  z.object({
    path: z.literal("jamb"),
    subjectIds: z.array(z.string().uuid()).length(4, "Pick four subjects, Use of English included"),
    examDate: date.nullable().optional(),
    ...names,
    ...partner,
  }),
  z.object({
    path: z.literal("professional"),
    institutionId: z.string().uuid(),
    stage: z.string().trim().min(1).max(60),
    courseIds: z.array(z.string().uuid()).min(1, "Pick at least one paper").max(10),
    dietId: z.string().uuid().nullable().optional(),
    ...names,
    ...partner,
  }),
]);
export type PathInput = z.infer<typeof PathBody>;

/** The JAMB institution. There's one. */
export async function jambInstitution() {
  const [j] = await db.select().from(institutions).where(eq(institutions.kind, "jamb")).orderBy(asc(institutions.createdAt)).limit(1);
  return j ?? null;
}

async function coursesOf(institutionId: string, ids: string[]) {
  const rows = await db.select().from(courses).where(and(eq(courses.institutionId, institutionId), inArray(courses.id, ids)));
  if (rows.length !== new Set(ids).size) fail(422, "Some of those courses aren't offered there. Go back and pick again.");
  return rows;
}

type Placement = {
  patch: Pick<typeof users.$inferInsert, "path" | "institutionId" | "departmentId" | "level" | "stage" | "dietId" | "examDate">;
  courseIds: string[];
};

/** Checks a path choice against the catalogue and says what to save. Throws a 4xx the student can act on. */
export async function placementFor(body: PathInput): Promise<Placement> {
  if (body.path === "university") {
    const [d] = await db
      .select({ id: departments.id, institutionId: faculties.institutionId })
      .from(departments)
      .innerJoin(faculties, eq(faculties.id, departments.facultyId))
      .where(eq(departments.id, body.departmentId));
    if (!d || d.institutionId !== body.institutionId) fail(422, "Pick a department at your school");
    await coursesOf(body.institutionId, body.courseIds);
    return {
      patch: { path: "university", institutionId: body.institutionId, departmentId: d.id, level: body.level, stage: null, dietId: null, examDate: null },
      courseIds: body.courseIds,
    };
  }

  if (body.path === "jamb") {
    const jamb = await jambInstitution();
    if (!jamb) fail(409, "JAMB practice isn't open yet");
    const picked = await coursesOf(jamb.id, body.subjectIds);
    const compulsory = await db.select({ id: courses.id, title: courses.title }).from(courses).where(and(eq(courses.institutionId, jamb.id), eq(courses.compulsory, true)));
    const missing = compulsory.find((c) => !picked.some((p) => p.id === c.id));
    if (missing) fail(422, `${missing.title} is compulsory. Pick it and three other subjects.`);
    if (body.examDate && body.examDate < lagosDate()) fail(422, "That date has passed. Pick your exam day, or leave it for later.");
    return {
      patch: { path: "jamb", institutionId: jamb.id, departmentId: null, level: null, stage: null, dietId: null, examDate: body.examDate ?? null },
      courseIds: body.subjectIds,
    };
  }

  const [inst] = await db.select().from(institutions).where(eq(institutions.id, body.institutionId));
  if (!inst || inst.kind !== "professional") fail(422, "Pick an exam body");
  if (inst.status !== "live") fail(409, `${inst.shortCode} isn't open yet. Join the waitlist and we'll tell you when it is.`);
  const papers = await coursesOf(inst.id, body.courseIds);
  if (papers.some((p) => p.stage !== body.stage)) fail(422, `Pick papers from ${inst.shortCode} ${body.stage}`);
  if (body.dietId) {
    const [diet] = await db.select().from(examDiets).where(and(eq(examDiets.id, body.dietId), eq(examDiets.institutionId, inst.id)));
    if (!diet) fail(422, "Pick one of the diets listed");
  }
  return {
    patch: { path: "professional", institutionId: inst.id, departmentId: null, level: null, stage: body.stage, dietId: body.dietId ?? null, examDate: null },
    courseIds: body.courseIds,
  };
}

/** Saves the path and replaces the student's courses. Stats, XP and past attempts stay. */
export async function savePlacement(userId: string, placement: Placement, extra: Partial<typeof users.$inferInsert>) {
  await db.transaction(async (tx) => {
    await tx.update(users).set({ ...placement.patch, ...extra }).where(eq(users.id, userId));
    await tx.delete(userCourses).where(eq(userCourses.userId, userId));
    await tx.insert(userCourses).values([...new Set(placement.courseIds)].map((courseId) => ({ userId, courseId }))).onConflictDoNothing();
  });
  const [u] = await db.select().from(users).where(eq(users.id, userId));
  return u;
}

/** The diet the student counts down to, with weeks left. */
export async function dietOf(user: Pick<User, "dietId">) {
  if (!user.dietId) return null;
  const [d] = await db.select().from(examDiets).where(eq(examDiets.id, user.dietId));
  if (!d) return null;
  return { id: d.id, name: d.name, startsOn: d.startsOn, weeksAway: Math.max(0, Math.ceil(daysUntil(d.startsOn, lagosDate()) / 7)) };
}

/** "ICAN Foundation, May 2027" and the days to go. Null when there's nothing ahead to count to. */
export async function countdownFor(user: Pick<User, "path" | "stage" | "dietId" | "examDate" | "institutionId">) {
  const today = lagosDate();
  if (user.path === "jamb" && user.examDate) {
    const days = daysUntil(user.examDate, today);
    return days >= 0 ? { label: `UTME ${user.examDate.slice(0, 4)}`, days } : null;
  }
  if (user.path === "professional" && user.dietId) {
    const [row] = await db.select({ d: examDiets, short: institutions.shortCode }).from(examDiets).innerJoin(institutions, eq(institutions.id, examDiets.institutionId)).where(eq(examDiets.id, user.dietId));
    if (!row) return null;
    const days = daysUntil(row.d.startsOn, today);
    return days >= 0 ? { label: `${[row.short, user.stage].filter(Boolean).join(" ")}, ${monthYear(row.d.startsOn)}`, days } : null;
  }
  return null;
}

/** Upcoming diets of an exam body, soonest first. */
export async function upcomingDiets(institutionId: string) {
  const today = lagosDate();
  const rows = await db.select().from(examDiets).where(eq(examDiets.institutionId, institutionId)).orderBy(asc(examDiets.startsOn));
  return rows
    .filter((d) => d.endsOn >= today)
    .map((d) => ({ id: d.id, name: d.name, startsOn: d.startsOn, endsOn: d.endsOn, weeksAway: Math.max(0, Math.ceil(daysUntil(d.startsOn, today) / 7)) }));
}
