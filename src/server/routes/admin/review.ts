import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { fail, parse } from "../../lib/http";
import { adminCourseIds, assertCourseAccess } from "../../middleware/admin";
import { publishDeck } from "../../services/decks";
import type { AppEnv, User } from "../../types";

const { uploads, courses, users, papers, cardDecks, cards, partners } = schema;

/** The review queue: papers waiting to be checked, and notes (decks) waiting to go live. Course admins see their courses. */
export const adminReviewRoutes = new Hono<AppEnv>();

const scoped = async (user: User) => {
  const scope = await adminCourseIds(user);
  return scope === "all" ? null : scope.length ? scope : ["00000000-0000-0000-0000-000000000000"];
};

adminReviewRoutes.get("/review-queue", async (c) => {
  const scope = await scoped(c.get("user"));
  const paperRows = await db
    .select({ u: uploads, code: courses.code, by: users.displayName, paperId: papers.id })
    .from(uploads)
    .innerJoin(courses, eq(courses.id, uploads.courseId))
    .innerJoin(users, eq(users.id, uploads.uploadedBy))
    .leftJoin(papers, eq(papers.uploadId, uploads.id))
    .where(and(eq(uploads.status, "in_review"), scope ? inArray(uploads.courseId, scope) : undefined))
    .orderBy(desc(uploads.createdAt));
  const noteRows = await db
    .select({
      d: cardDecks,
      code: courses.code,
      by: users.displayName,
      partner: partners.name,
      n: sql<number>`(select count(*)::int from ${cards} k where k.deck_id = ${cardDecks.id})`,
    })
    .from(cardDecks)
    .innerJoin(courses, eq(courses.id, cardDecks.courseId))
    .innerJoin(users, eq(users.id, cardDecks.createdBy))
    .leftJoin(partners, eq(partners.id, cardDecks.partnerId))
    .where(and(eq(cardDecks.status, "in_review"), sql`coalesce(${cardDecks.reviewStatus}, 'in_review') = 'in_review'`, scope ? inArray(cardDecks.courseId, scope) : undefined))
    .orderBy(desc(cardDecks.createdAt));
  return c.json({
    papers: paperRows.map((r) => ({
      id: r.u.id,
      courseCode: r.code,
      session: r.u.session,
      semester: r.u.semester,
      examType: r.u.examType,
      status: r.u.status,
      pages: r.u.files.length,
      uploadedBy: r.by,
      createdAt: r.u.createdAt,
      paperId: r.paperId,
    })),
    notes: noteRows.map((r) => ({
      id: r.d.id,
      title: r.d.title,
      course: r.code,
      uploader: r.partner ? `${r.by ?? "Someone"} · ${r.partner}` : (r.by ?? "An admin"),
      source: r.d.source,
      cards: r.n,
      dupesRemoved: r.d.dupesRemoved,
      at: r.d.createdAt,
    })),
  });
});

async function note(user: User, id: string) {
  const [d] = z.string().uuid().safeParse(id).success ? await db.select().from(cardDecks).where(eq(cardDecks.id, id)) : [];
  if (!d) fail(404, "Note not found");
  await assertCourseAccess(user, d.courseId);
  return d;
}

/** POST /admin/notes/:id/publish — the cards go live for the course's students. */
adminReviewRoutes.post("/notes/:id/publish", async (c) => {
  const d = await note(c.get("user"), c.req.param("id"));
  return c.json({ ok: true, ...(await publishDeck(d)) });
});

/** POST /admin/notes/:id/send-back { comment } — the uploader sees the comment and can upload again. */
adminReviewRoutes.post("/notes/:id/send-back", async (c) => {
  const d = await note(c.get("user"), c.req.param("id"));
  const { comment } = parse(z.object({ comment: z.string().trim().min(3).max(1000) }), await c.req.json());
  if (d.status === "published") fail(409, "This note is already live. Unpublish it first.");
  await db.update(cardDecks).set({ reviewStatus: "sent_back", adminComment: comment, updatedAt: new Date() }).where(eq(cardDecks.id, d.id));
  return c.json({ status: "sent_back" });
});

adminReviewRoutes.post("/notes/:id/reject", async (c) => {
  const d = await note(c.get("user"), c.req.param("id"));
  const body = parse(z.object({ comment: z.string().trim().max(1000).optional() }), await c.req.json().catch(() => ({})));
  if (d.status === "published") fail(409, "This note is already live. Unpublish it first.");
  await db.update(cardDecks).set({ reviewStatus: "rejected", adminComment: body.comment ?? d.adminComment, updatedAt: new Date() }).where(eq(cardDecks.id, d.id));
  return c.json({ status: "rejected" });
});
