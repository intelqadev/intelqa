import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { fail, parse } from "../../lib/http";
import type { AppEnv } from "../../types";

const { institutions, courses, courseDepartments, topics, examDiets, questions, waitlist } = schema;

/** Super admins only (see index.ts): JAMB and the exam bodies, their papers, diets and topics. */
export const adminCatalogueRoutes = new Hono<AppEnv>();

const uuid = z.string().uuid();

/** GET /admin/catalogue/bodies — JAMB and professional bodies with levels, papers, diets and waitlists. */
adminCatalogueRoutes.get("/bodies", async (c) => {
  const insts = await db.select().from(institutions).where(inArray(institutions.kind, ["jamb", "professional"])).orderBy(asc(institutions.kind), asc(institutions.name));
  const ids = insts.map((i) => i.id);
  if (!ids.length) return c.json({ bodies: [] });
  const [crs, diets, waits, topicRows] = await Promise.all([
    db
      .select({
        c: courses,
        questions: sql<number>`(select count(*)::int from questions q where q.course_id = "courses"."id" and q.status = 'approved')`,
        papers: sql<number>`(select count(*)::int from papers p where p.course_id = "courses"."id" and p.status = 'published')`,
        students: sql<number>`(select count(*)::int from user_courses uc where uc.course_id = "courses"."id")`,
      })
      .from(courses)
      .where(inArray(courses.institutionId, ids))
      .orderBy(asc(courses.level), asc(courses.title)),
    db.select().from(examDiets).where(inArray(examDiets.institutionId, ids)).orderBy(asc(examDiets.startsOn)),
    db.select({ id: waitlist.institutionId, n: sql<number>`count(*)::int` }).from(waitlist).where(inArray(waitlist.institutionId, ids)).groupBy(waitlist.institutionId),
    db.select().from(topics).where(inArray(topics.courseId, (await db.select({ id: courses.id }).from(courses).where(inArray(courses.institutionId, ids))).map((r) => r.id).concat("00000000-0000-0000-0000-000000000000"))).orderBy(asc(topics.position)),
  ]);
  return c.json({
    bodies: insts.map((i) => {
      const mine = crs.filter((r) => r.c.institutionId === i.id);
      const stageNames = [...new Set(mine.map((r) => r.c.stage ?? (i.kind === "jamb" ? "Subjects" : "Other")))];
      return {
        id: i.id,
        name: i.name,
        shortCode: i.shortCode,
        kind: i.kind,
        status: i.status,
        waitlist: waits.find((w) => w.id === i.id)?.n ?? 0,
        diets: diets.filter((d) => d.institutionId === i.id).map((d) => ({ id: d.id, name: d.name, startsOn: d.startsOn, endsOn: d.endsOn })),
        stages: stageNames.map((name) => ({
          name,
          papers: mine
            .filter((r) => (r.c.stage ?? (i.kind === "jamb" ? "Subjects" : "Other")) === name)
            .map((r) => ({
              ...r.c,
              questions: r.questions,
              papers: r.papers,
              students: r.students,
              topics: topicRows.filter((t) => t.courseId === r.c.id).map((t) => ({ id: t.id, name: t.name, position: t.position })),
            })),
        })),
      };
    }),
  });
});

const DietBody = z.object({ name: z.string().trim().min(3).max(60), startsOn: z.string().date(), endsOn: z.string().date() }).refine((b) => b.endsOn >= b.startsOn, { message: "The diet has to end on or after its first day", path: ["endsOn"] });

adminCatalogueRoutes.post("/bodies/:id/diets", async (c) => {
  const [inst] = uuid.safeParse(c.req.param("id")).success ? await db.select().from(institutions).where(eq(institutions.id, c.req.param("id"))) : [];
  if (!inst || inst.kind !== "professional") fail(404, "Exam body not found");
  const body = parse(DietBody, await c.req.json());
  const [row] = await db.insert(examDiets).values({ ...body, institutionId: inst.id }).returning();
  return c.json(row, 201);
});

adminCatalogueRoutes.delete("/diets/:id", async (c) => {
  // Students counting down to it lose the countdown (diet_id is set null), nothing else.
  await db.delete(examDiets).where(eq(examDiets.id, c.req.param("id")));
  return c.json({ ok: true });
});

const CourseBody = z.object({
  institutionId: uuid,
  code: z.string().trim().min(1).max(16),
  title: z.string().trim().min(2).max(120),
  stage: z.string().trim().min(1).max(60).nullish(),
  compulsory: z.boolean().default(false),
  level: z.number().int().min(1).max(900).default(100),
  semester: z.number().int().min(1).max(3).default(1),
  optionCount: z.number().int().min(4).max(5).default(4),
  negativeMark: z.number().min(0).max(1).default(0),
  departmentIds: z.array(uuid).default([]),
});

/** POST /admin/catalogue/courses — a course, JAMB subject or professional paper. Starts as a draft. */
adminCatalogueRoutes.post("/courses", async (c) => {
  const { departmentIds, ...body } = parse(CourseBody, await c.req.json());
  const [inst] = await db.select().from(institutions).where(eq(institutions.id, body.institutionId));
  if (!inst) fail(404, "Institution not found");
  // University codes look like "STA 111"; JAMB subjects and papers keep whatever code the body uses.
  const code = inst.kind === "university" ? body.code.toUpperCase().replace(/^([A-Z]+) ?(\d+)$/, "$1 $2") : body.code.toUpperCase();
  if (await db.$count(courses, and(eq(courses.institutionId, inst.id), eq(courses.code, code)))) fail(409, `${inst.shortCode} already has ${code}`);
  const [row] = await db.insert(courses).values({ ...body, code, stage: body.stage ?? null, status: "draft" }).returning();
  if (departmentIds.length) await db.insert(courseDepartments).values(departmentIds.map((departmentId) => ({ courseId: row.id, departmentId })));
  return c.json(row, 201);
});

/** PATCH /admin/catalogue/courses/:id — rename, change the format, move level, or go live / back to draft. */
adminCatalogueRoutes.patch("/courses/:id", async (c) => {
  const body = parse(
    CourseBody.omit({ institutionId: true, departmentIds: true }).partial().extend({ status: z.enum(["draft", "live"]).optional() }),
    await c.req.json(),
  );
  const [row] = Object.keys(body).length ? await db.update(courses).set({ ...body, code: body.code?.toUpperCase() }).where(eq(courses.id, c.req.param("id"))).returning() : [];
  if (!row) fail(404, "Course not found");
  return c.json(row);
});

/** DELETE /admin/catalogue/courses/:id — only while nothing has been published or sat in it. */
adminCatalogueRoutes.delete("/courses/:id", async (c) => {
  const id = c.req.param("id");
  if (!uuid.safeParse(id).success) fail(404, "Course not found");
  if (await db.$count(schema.papers, and(eq(schema.papers.courseId, id), eq(schema.papers.status, "published")))) fail(409, "This course has published papers. Unpublish them, or set the course back to draft instead.");
  if (await db.$count(schema.attempts, eq(schema.attempts.courseId, id))) fail(409, "Students have practised in this course. Set it back to draft instead.");
  await db.delete(courses).where(eq(courses.id, id));
  return c.json({ ok: true });
});

/* Topics. POST takes the course id in the body, or in the path (/topics/:courseId). */

async function addTopic(courseId: string, name: string) {
  const [course] = uuid.safeParse(courseId).success ? await db.select({ id: courses.id }).from(courses).where(eq(courses.id, courseId)) : [];
  if (!course) fail(404, "Course not found");
  const n = await db.$count(topics, eq(topics.courseId, courseId));
  const [row] = await db.insert(topics).values({ courseId, name, position: n }).returning();
  return row;
}

const name = z.string().trim().min(2).max(80);

adminCatalogueRoutes.post("/topics", async (c) => {
  const body = parse(z.object({ courseId: uuid, name }), await c.req.json());
  return c.json(await addTopic(body.courseId, body.name), 201);
});

adminCatalogueRoutes.post("/topics/:id", async (c) => {
  const body = parse(z.object({ name }), await c.req.json());
  return c.json(await addTopic(c.req.param("id"), body.name), 201);
});

adminCatalogueRoutes.patch("/topics/:id", async (c) => {
  const body = parse(z.object({ name: name.optional(), position: z.number().int().min(0).optional() }), await c.req.json());
  const [row] = Object.keys(body).length ? await db.update(topics).set(body).where(eq(topics.id, c.req.param("id"))).returning() : [];
  if (!row) fail(404, "Topic not found");
  return c.json(row);
});

/** DELETE /admin/catalogue/topics/:id?mergeInto= — its questions move to another topic or become untagged. */
adminCatalogueRoutes.delete("/topics/:id", async (c) => {
  const id = c.req.param("id");
  const into = c.req.query("mergeInto") || null;
  await db.update(questions).set({ topicId: into }).where(eq(questions.topicId, id));
  await db.delete(topics).where(eq(topics.id, id));
  return c.json({ ok: true });
});
