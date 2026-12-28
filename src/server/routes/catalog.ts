import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail, parse } from "../lib/http";
import { courseRank } from "../services/leaderboard";
import { liveQuestion, mistakeIds } from "../services/sessions";
import { upcomingDiets } from "../services/paths";
import type { AppEnv } from "../types";

const { institutions, faculties, departments, courses, topics, userCourseStats, institutionRequests } = schema;

export const catalogRoutes = new Hono<AppEnv>();

/** Live quizzes in the course row being selected. */
const liveQuizCount = sql<number>`(select count(*)::int from quizzes z where z.course_id = courses.id and z.status = 'live' and (z.closes_at is null or z.closes_at > now()))`;

/** GET /catalog/institutions?q= — live schools first, then the waitlist. */
catalogRoutes.get("/institutions", async (c) => {
  const q = c.req.query("q")?.trim();
  const kind = parse(z.enum(["university", "jamb", "professional"]).default("university"), c.req.query("kind"));
  const rows = await db
    .select({
      id: institutions.id,
      name: institutions.name,
      shortCode: institutions.shortCode,
      status: institutions.status,
      liveCourses: sql<number>`(select count(*)::int from courses where courses.institution_id = institutions.id and courses.status = 'live')`,
    })
    .from(institutions)
    // Universities unless asked otherwise: JAMB and the exam bodies have their own setup steps.
    .where(and(eq(institutions.kind, kind), q ? sql`(${institutions.name} ilike ${"%" + q + "%"} or ${institutions.shortCode} ilike ${"%" + q + "%"})` : undefined))
    .orderBy(sql`${institutions.status} = 'live' desc`, asc(institutions.name));
  return c.json({ institutions: rows });
});

/** POST /catalog/institution-requests — "Request my school". */
catalogRoutes.post("/institution-requests", async (c) => {
  const { name } = parse(z.object({ name: z.string().min(2).max(120) }), await c.req.json());
  await db.insert(institutionRequests).values({ name, userId: c.get("user").id });
  return c.json({ ok: true }, 201);
});

/** GET /catalog/institutions/:id/faculties — faculties with their departments. */
catalogRoutes.get("/institutions/:id/faculties", async (c) => {
  const fs = await db.select().from(faculties).where(eq(faculties.institutionId, c.req.param("id"))).orderBy(asc(faculties.name));
  const ds = fs.length
    ? await db.select().from(departments).where(inArray(departments.facultyId, fs.map((f) => f.id))).orderBy(asc(departments.name))
    : [];
  return c.json({
    faculties: fs.map((f) => ({ id: f.id, name: f.name, departments: ds.filter((d) => d.facultyId === f.id).map((d) => ({ id: d.id, name: d.name })) })),
  });
});

/**
 * GET /catalog/courses?institutionId=&departmentId=&level= — courses for onboarding.
 * Courses the department takes are pre-ticked. Courses with no papers yet stay visible.
 */
catalogRoutes.get("/courses", async (c) => {
  const user = c.get("user");
  const institutionId = c.req.query("institutionId") ?? user.institutionId;
  if (!institutionId) fail(422, "institutionId is required");
  const departmentId = c.req.query("departmentId") ?? user.departmentId;
  const level = Number(c.req.query("level") ?? user.level ?? 100);

  const rows = await db
    .select({
      id: courses.id,
      code: courses.code,
      title: courses.title,
      level: courses.level,
      semester: courses.semester,
      status: courses.status,
      optionCount: courses.optionCount,
      negativeMark: courses.negativeMark,
      papers: sql<number>`(select count(*)::int from papers p where p.course_id = courses.id and p.status = 'published')`,
      quizzes: liveQuizCount,
      suggested: departmentId
        ? sql<boolean>`exists (select 1 from course_departments cd where cd.course_id = ${courses.id} and cd.department_id = ${departmentId})`
        : sql<boolean>`false`,
    })
    .from(courses)
    .where(and(eq(courses.institutionId, institutionId), eq(courses.level, level)))
    .orderBy(asc(courses.code));
  return c.json({ courses: rows });
});

/** GET /catalog/search-courses?q= — add an elective outside the department list. */
catalogRoutes.get("/search-courses", async (c) => {
  const user = c.get("user");
  const q = c.req.query("q")?.trim() ?? "";
  if (!user.institutionId || q.length < 2) return c.json({ courses: [] });
  const rows = await db
    .select({
      id: courses.id,
      code: courses.code,
      title: courses.title,
      status: courses.status,
      papers: sql<number>`(select count(*)::int from papers p where p.course_id = courses.id and p.status = 'published')`,
      quizzes: liveQuizCount,
    })
    .from(courses)
    // Spaces are optional in a search: "zly103" finds ZLY 103.
    .where(and(eq(courses.institutionId, user.institutionId), sql`(replace(${courses.code}, ' ', '') ilike ${"%" + q.replace(/\s+/g, "") + "%"} or ${courses.title} ilike ${"%" + q + "%"})`))
    .orderBy(asc(courses.code))
    .limit(20);
  return c.json({ courses: rows });
});

/** GET /catalog/courses/:id — course page: score, rank, topics with mastery, papers with best score. */
catalogRoutes.get("/courses/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id");
  const [course] = await db.select().from(courses).where(eq(courses.id, id));
  if (!course) fail(404, "Course not found");
  const [extra] = await db.select({ quizzes: liveQuizCount }).from(courses).where(eq(courses.id, id));
  const questions = await db.$count(schema.questions, and(eq(schema.questions.courseId, id), liveQuestion, eq(schema.questions.answerVerified, true)));

  const [stat] = await db.select().from(userCourseStats).where(and(eq(userCourseStats.userId, user.id), eq(userCourseStats.courseId, id)));
  const rank = await courseRank(id, user.id);

  const topicRows = await db.execute<{ id: string; name: string; questions: number; answered: number; correct: number }>(sql`
    select t.id, t.name,
      (select count(*)::int from questions q where q.topic_id = t.id and q.status = 'approved' and not q.auto_hidden) as questions,
      (select count(*)::int from attempt_answers aa join attempts a on a.id = aa.attempt_id join questions q on q.id = aa.question_id
         where q.topic_id = t.id and a.user_id = ${user.id} and aa.chosen_option is not null) as answered,
      (select count(*)::int from attempt_answers aa join attempts a on a.id = aa.attempt_id join questions q on q.id = aa.question_id
         where q.topic_id = t.id and a.user_id = ${user.id} and aa.correct) as correct
    from topics t where t.course_id = ${id}
    order by t.position, t.name
  `);

  const paperRows = await db.execute<{ id: string; session: string; exam_type: string; time_limit_min: number; option_count: number; negative_mark: number; questions: number; best: number | null; tried: number }>(sql`
    select p.id, p.session, p.exam_type, p.time_limit_min, p.option_count, p.negative_mark,
      (select count(*)::int from paper_questions pq where pq.paper_id = p.id) as questions,
      (select max(greatest(a.score, 0) / nullif(a.max_score, 0) * 100) from attempts a where a.paper_id = p.id and a.user_id = ${user.id} and a.submitted_at is not null) as best,
      (select count(*)::int from attempts a where a.paper_id = p.id and a.user_id = ${user.id}) as tried
    from papers p where p.course_id = ${id} and p.status = 'published'
    order by p.session desc, p.exam_type
  `);

  return c.json({
    course,
    courseScore: stat?.courseScore ?? null,
    rankedAttempts: stat?.rankedAttempts ?? 0,
    rank,
    quizzes: Number(extra.quizzes),
    questions,
    mistakes: (await mistakeIds(user.id, id)).length,
    topics: Array.from(topicRows).map((t) => ({
      id: t.id,
      name: t.name,
      questions: Number(t.questions),
      mastery: Number(t.answered) > 0 ? Math.round((Number(t.correct) / Number(t.answered)) * 100) : null,
    })),
    papers: Array.from(paperRows).map((p) => ({
      id: p.id,
      session: p.session,
      examType: p.exam_type,
      timeLimitMin: Number(p.time_limit_min),
      optionCount: Number(p.option_count),
      negativeMark: Number(p.negative_mark),
      questions: Number(p.questions),
      best: p.best == null ? null : Math.round(Number(p.best)),
      tried: Number(p.tried) > 0,
    })),
  });
});

/** GET /catalog/courses/:id/topics — plain topic list. */
catalogRoutes.get("/courses/:id/topics", async (c) => {
  const rows = await db
    .select({
      id: topics.id,
      courseId: topics.courseId,
      name: topics.name,
      position: topics.position,
      questions: sql<number>`(select count(*)::int from questions q where q.topic_id = "topics"."id" and q.status = 'approved' and not q.auto_hidden)`,
    })
    .from(topics)
    .where(eq(topics.courseId, c.req.param("id")))
    .orderBy(asc(topics.position));
  return c.json({ topics: rows });
});


/* ── Paths: university, JAMB and professional exams ── */

const publishedPapers = sql<number>`(select count(*)::int from papers p where p.course_id = courses.id and p.status = 'published')`;

/** Groups a body's papers by level, in the order the levels come (their courses' level numbers). */
function byStage<T extends { stage: string | null; level: number }>(rows: T[]) {
  const stages = new Map<string, { name: string; order: number; papers: T[] }>();
  for (const r of rows) {
    const name = r.stage ?? "Other";
    const s = stages.get(name) ?? { name, order: r.level, papers: [] };
    s.order = Math.min(s.order, r.level);
    s.papers.push(r);
    stages.set(name, s);
  }
  return [...stages.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

/** GET /catalog/paths — everything the first setup step offers, by path. */
catalogRoutes.get("/paths", async (c) => {
  const user = c.get("user");
  const insts = await db
    .select({ id: institutions.id, name: institutions.name, shortCode: institutions.shortCode, status: institutions.status, kind: institutions.kind, courses: sql<number>`(select count(*)::int from courses where courses.institution_id = institutions.id and courses.status = 'live')` })
    .from(institutions)
    .orderBy(sql`${institutions.status} = 'live' desc`, asc(institutions.name));
  const jamb = insts.find((i) => i.kind === "jamb");
  const bodies = insts.filter((i) => i.kind === "professional");
  const courseRows = await db
    .select({ id: courses.id, institutionId: courses.institutionId, code: courses.code, title: courses.title, compulsory: courses.compulsory, stage: courses.stage, level: courses.level, papers: publishedPapers })
    .from(courses)
    .where(and(inArray(courses.institutionId, [...(jamb ? [jamb.id] : []), ...bodies.map((b) => b.id), "00000000-0000-0000-0000-000000000000"]), eq(courses.status, "live")))
    .orderBy(asc(courses.compulsory), asc(courses.title));
  const waiting = new Set((await db.select({ id: schema.waitlist.institutionId }).from(schema.waitlist).where(eq(schema.waitlist.userId, user.id))).map((w) => w.id));
  return c.json({
    university: { schools: insts.filter((i) => i.kind === "university").map((i) => ({ id: i.id, name: i.name, shortCode: i.shortCode, status: i.status, courses: i.courses })) },
    jamb: jamb
      ? {
          id: jamb.id,
          subjects: courseRows
            .filter((r) => r.institutionId === jamb.id)
            .sort((a, b) => Number(b.compulsory) - Number(a.compulsory) || a.title.localeCompare(b.title))
            .map((r) => ({ id: r.id, code: r.code, title: r.title, compulsory: r.compulsory, papers: r.papers })),
        }
      : null,
    professional: {
      bodies: bodies.map((b) => ({
        id: b.id,
        name: b.name,
        shortCode: b.shortCode,
        status: b.status,
        stages: byStage(courseRows.filter((r) => r.institutionId === b.id)).map((s) => ({ name: s.name, papers: s.papers.length })),
        waitlisted: waiting.has(b.id),
      })),
    },
  });
});

/** GET /catalog/bodies/:id — an exam body's levels, papers and upcoming diets. */
catalogRoutes.get("/bodies/:id", async (c) => {
  const id = c.req.param("id");
  const [inst] = z.string().uuid().safeParse(id).success ? await db.select().from(institutions).where(eq(institutions.id, id)) : [];
  if (!inst || inst.kind !== "professional") fail(404, "Exam body not found");
  const rows = await db
    .select({ id: courses.id, code: courses.code, title: courses.title, stage: courses.stage, level: courses.level, papers: publishedPapers })
    .from(courses)
    .where(and(eq(courses.institutionId, inst.id), eq(courses.status, "live")))
    .orderBy(asc(courses.title));
  return c.json({
    id: inst.id,
    name: inst.name,
    shortCode: inst.shortCode,
    status: inst.status,
    stages: byStage(rows).map((s) => ({ name: s.name, papers: s.papers.map((p) => ({ id: p.id, code: p.code, title: p.title, papers: p.papers })) })),
    diets: await upcomingDiets(inst.id),
  });
});
