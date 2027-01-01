import { Hono } from "hono";
import { z } from "zod";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail, parse } from "../lib/http";
import { lagosDate } from "../lib/time";
import { accessOf, freeTrialCourseIds, requirePremium } from "../services/premium";
import { CARD_SESSION_MAX, GRADES, NEW_CARDS_PER_DAY, schedule } from "@/shared/cards";
import type { AppEnv, User } from "../types";

const { cards, cardDecks, cardProgress, courses, userCourses, adminCourses } = schema;

export const cardRoutes = new Hono<AppEnv>();

const PREMIUM = "Flashcards are part of Premium.";

/** Students study the courses they take; admins can also try the ones they manage. */
async function assertMine(user: User, courseId: string) {
  if (user.role === "super_admin") return;
  const [row] = await db.select({ id: userCourses.courseId }).from(userCourses).where(and(eq(userCourses.userId, user.id), eq(userCourses.courseId, courseId)));
  if (row) return;
  const [managed] = user.role === "content_admin" ? await db.select({ id: adminCourses.courseId }).from(adminCourses).where(and(eq(adminCourses.userId, user.id), eq(adminCourses.courseId, courseId))) : [];
  if (!managed) fail(403, "Add this course to study its flashcards");
}

/** GET /cards — the student's courses that have flashcards, and what's waiting in each today. Open to free students as a preview. */
cardRoutes.get("/", async (c) => {
  const user = c.get("user");
  const today = lagosDate();
  const rows = await db.execute<{ id: string; code: string; title: string; decks: number; cards: number; seen: number; due: number; started_today: number }>(sql`
    select co.id, co.code, co.title,
      count(distinct d.id)::int as decks,
      count(k.id)::int as cards,
      count(p.card_id)::int as seen,
      count(p.card_id) filter (where p.due_at <= now())::int as due,
      count(p.card_id) filter (where p.started_on = ${today})::int as started_today
    from ${userCourses} uc
    join ${courses} co on co.id = uc.course_id
    join ${cardDecks} d on d.course_id = co.id and d.status = 'published'
    join ${cards} k on k.deck_id = d.id
    left join ${cardProgress} p on p.card_id = k.id and p.user_id = ${user.id}
    where uc.user_id = ${user.id}
    group by co.id, co.code, co.title
    order by co.code
  `);
  const { full } = await accessOf(user);
  const ft = full ? new Set<string>() : await freeTrialCourseIds(Array.from(rows).map((r) => r.id));
  return c.json({
    locked: !full,
    courses: Array.from(rows).map((r) => ({
      ...{ freeTrial: ft.has(r.id) },
      id: r.id,
      code: r.code,
      title: r.title,
      decks: r.decks,
      cards: r.cards,
      seen: r.seen,
      due: r.due,
      fresh: Math.min(r.cards - r.seen, Math.max(0, NEW_CARDS_PER_DAY - r.started_today)),
    })),
  });
});

/** GET /cards/session?course= — today's cards: the ones due, longest overdue first, then up to the day's new ones. */
cardRoutes.get("/session", async (c) => {
  const user = c.get("user");
  const courseId = parse(z.string().uuid(), c.req.query("course"));
  if (!(await freeTrialCourseIds([courseId])).has(courseId)) await requirePremium(user, PREMIUM);
  await assertMine(user, courseId);
  const [course] = await db.select({ id: courses.id, code: courses.code, title: courses.title }).from(courses).where(eq(courses.id, courseId));
  if (!course) fail(404, "Course not found");

  // source: the centre or ambassador whose notes the card came from ("Notes from FinePoint Tutors").
  const fields = { id: cards.id, kind: cards.kind, front: cards.front, back: cards.back, concept: cards.concept, deck: cardDecks.title, source: schema.partners.name };
  const published = and(eq(cardDecks.courseId, courseId), eq(cardDecks.status, "published"));
  const mine = and(eq(cardProgress.cardId, cards.id), eq(cardProgress.userId, user.id));

  const due = await db
    .select({ ...fields, p: cardProgress })
    .from(cards)
    .innerJoin(cardDecks, eq(cardDecks.id, cards.deckId))
    .leftJoin(schema.partners, eq(schema.partners.id, cardDecks.partnerId))
    .innerJoin(cardProgress, mine)
    .where(and(published, sql`${cardProgress.dueAt} <= now()`))
    .orderBy(asc(cardProgress.dueAt))
    .limit(CARD_SESSION_MAX);

  const [{ started }] = await db
    .select({ started: sql<number>`count(*)::int` })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(cardDecks, eq(cardDecks.id, cards.deckId))
    .where(and(eq(cardProgress.userId, user.id), eq(cardProgress.startedOn, lagosDate()), eq(cardDecks.courseId, courseId)));
  const room = Math.min(CARD_SESSION_MAX - due.length, Math.max(0, NEW_CARDS_PER_DAY - started));
  const fresh = room
    ? await db
        .select(fields)
        .from(cards)
        .innerJoin(cardDecks, eq(cardDecks.id, cards.deckId))
        .leftJoin(schema.partners, eq(schema.partners.id, cardDecks.partnerId))
        .leftJoin(cardProgress, mine)
        .where(and(published, sql`${cardProgress.cardId} is null`))
        .orderBy(asc(cardDecks.publishedAt), asc(cards.position))
        .limit(room)
    : [];

  // When nothing is waiting, say when to come back.
  const [next] = await db
    .select({ at: sql<string | null>`min(${cardProgress.dueAt})` })
    .from(cardProgress)
    .innerJoin(cards, eq(cards.id, cardProgress.cardId))
    .innerJoin(cardDecks, eq(cardDecks.id, cards.deckId))
    .where(and(eq(cardProgress.userId, user.id), published, sql`${cardProgress.dueAt} > now()`));

  return c.json({
    course,
    cards: [
      ...due.map(({ p, ...card }) => ({ ...card, state: { ease: p.ease, intervalDays: p.intervalDays, reviews: p.reviews, lapses: p.lapses } })),
      ...fresh.map((card) => ({ ...card, state: null })),
    ],
    nextDueAt: next?.at ? new Date(next.at) : null,
  });
});

/**
 * POST /cards/:id/grade { grade, reviews } — how well the student remembered it. `reviews` is the count
 * they saw; if it no longer matches (a resend after a dropped reply, a second phone) nothing changes
 * and the saved state comes back.
 */
cardRoutes.post("/:id/grade", async (c) => {
  const user = c.get("user");
  const id = parse(z.string().uuid(), c.req.param("id"));
  const body = parse(z.object({ grade: z.enum(GRADES), reviews: z.number().int().min(0) }), await c.req.json());
  await requirePremium(user, PREMIUM);
  const [card] = await db.select({ courseId: cardDecks.courseId, status: cardDecks.status }).from(cards).innerJoin(cardDecks, eq(cardDecks.id, cards.deckId)).where(eq(cards.id, id));
  if (!card || card.status !== "published") fail(404, "This card has been removed");
  await assertMine(user, card.courseId);

  const key = and(eq(cardProgress.userId, user.id), eq(cardProgress.cardId, id));
  const [prev] = await db.select().from(cardProgress).where(key);
  let saved = prev;
  if ((prev?.reviews ?? 0) === body.reviews) {
    const now = new Date();
    const set = { ...schedule(prev ?? null, body.grade, now), lastGrade: body.grade, reviewedAt: now };
    const [row] = prev
      ? await db.update(cardProgress).set(set).where(and(key, eq(cardProgress.reviews, prev.reviews))).returning()
      : await db.insert(cardProgress).values({ ...set, userId: user.id, cardId: id, startedOn: lagosDate(now) }).onConflictDoNothing().returning();
    saved = row ?? (await db.select().from(cardProgress).where(key))[0];
  }
  return c.json({ state: { ease: saved.ease, intervalDays: saved.intervalDays, reviews: saved.reviews, lapses: saved.lapses }, dueAt: saved.dueAt });
});
