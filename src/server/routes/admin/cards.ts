import { Hono } from "hono";
import { z } from "zod";
import { and, asc, desc, eq, inArray, max, sql } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { env } from "../../env";
import { fail, parse } from "../../lib/http";
import { signedUrl } from "../../lib/storage";
import { checkFiles, formFiles, store } from "../../lib/upload-files";
import { adminCourseIds, assertCourseAccess } from "../../middleware/admin";
import { startCardMaking } from "../../services/card-maker";
import { notify } from "../../services/notify";
import { withFullAccess } from "../../services/premium";
import { hasCloze } from "@/shared/cards";
import type { AppEnv, User } from "../../types";

const { cardDecks, cards, courses, users, userCourses } = schema;

export const adminCardRoutes = new Hono<AppEnv>();

/** A run that hasn't reported for this long was cut off; let the admin start it again. */
const STALLED_MS = 6 * 60_000;
const stalled = (d: typeof cardDecks.$inferSelect) => d.status === "processing" && Date.now() - d.updatedAt.getTime() > STALLED_MS;

async function deckFor(user: User, id: string) {
  const [d] = z.string().uuid().safeParse(id).success ? await db.select().from(cardDecks).where(eq(cardDecks.id, id)) : [];
  if (!d) fail(404, "Deck not found");
  await assertCourseAccess(user, d.courseId);
  return d;
}

/** GET /admin/cards — decks in the admin's courses. */
adminCardRoutes.get("/", async (c) => {
  const scope = await adminCourseIds(c.get("user"));
  if (scope !== "all" && !scope.length) return c.json({ decks: [] });
  const rows = await db
    .select({
      d: cardDecks,
      code: courses.code,
      by: users.displayName,
      cards: sql<number>`(select count(*)::int from cards c where c.deck_id = ${cardDecks.id})`,
      students: sql<number>`(select count(distinct p.user_id)::int from card_progress p join cards c on c.id = p.card_id where c.deck_id = ${cardDecks.id})`,
    })
    .from(cardDecks)
    .innerJoin(courses, eq(courses.id, cardDecks.courseId))
    .innerJoin(users, eq(users.id, cardDecks.createdBy))
    .where(scope === "all" ? undefined : inArray(cardDecks.courseId, scope))
    .orderBy(desc(cardDecks.createdAt));
  return c.json({
    decks: rows.map((r) => ({ id: r.d.id, title: r.d.title, courseCode: r.code, status: stalled(r.d) ? "failed" : r.d.status, cards: r.cards, students: r.students, createdBy: r.by, createdAt: r.d.createdAt })),
  });
});

/** POST /admin/cards — multipart: courseId, title, files[]. With no files, an empty deck to write by hand. */
adminCardRoutes.post("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.parseBody({ all: true });
  const fields = parse(z.object({ courseId: z.string().uuid(), title: z.string().trim().min(3).max(100) }), body);
  await assertCourseAccess(user, fields.courseId);
  const files = formFiles(body);
  if (files.length) checkFiles(files);
  const [deck] = await db
    .insert(cardDecks)
    .values({ ...fields, createdBy: user.id, status: files.length ? "processing" : "in_review" })
    .returning();
  if (files.length) {
    try {
      const stored = await store(`cards/${deck.id}`, files, "file");
      await db.update(cardDecks).set({ files: stored }).where(eq(cardDecks.id, deck.id));
    } catch (e) {
      await db.delete(cardDecks).where(eq(cardDecks.id, deck.id));
      throw e;
    }
    startCardMaking(deck.id);
  }
  return c.json({ id: deck.id }, 202);
});

/** GET /admin/cards/:id — the deck, its cards and links to the material. The screen polls this while cards are being made. */
adminCardRoutes.get("/:id", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  const [course] = await db.select({ id: courses.id, code: courses.code, title: courses.title }).from(courses).where(eq(courses.id, d.courseId));
  const list = await db
    .select({ id: cards.id, kind: cards.kind, front: cards.front, back: cards.back, concept: cards.concept, sourcePage: cards.sourcePage })
    .from(cards)
    .where(eq(cards.deckId, d.id))
    .orderBy(asc(cards.position), asc(cards.createdAt));
  const files = await Promise.all(d.files.map(async (f) => ({ name: f.name, url: await signedUrl(env.STORAGE_BUCKET_UPLOADS, f.path).catch(() => null) })));
  const stuck = stalled(d);
  return c.json({
    deck: { id: d.id, title: d.title, status: stuck ? "failed" : d.status, progress: d.progress, log: d.log, error: stuck ? "This stopped before it finished. Try again." : d.error, publishedAt: d.publishedAt },
    course,
    files,
    cards: list,
  });
});

adminCardRoutes.patch("/:id", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  const body = parse(z.object({ title: z.string().trim().min(3).max(100) }), await c.req.json());
  await db.update(cardDecks).set({ ...body, updatedAt: new Date() }).where(eq(cardDecks.id, d.id));
  return c.json({ ok: true });
});

/** POST /admin/cards/:id/publish — the admin has read the cards. Students hear about a deck once. */
adminCardRoutes.post("/:id/publish", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  if (d.status === "processing") fail(409, "The cards are still being made");
  if (d.status === "published") return c.json({ ok: true, told: 0 });
  const n = await db.$count(cards, eq(cards.deckId, d.id));
  if (!n) fail(422, "Add at least one card first");
  await db.update(cardDecks).set({ status: "published", error: null, publishedAt: d.publishedAt ?? new Date(), updatedAt: new Date() }).where(eq(cardDecks.id, d.id));
  if (d.publishedAt) return c.json({ ok: true, told: 0 });

  const [course] = await db.select({ code: courses.code }).from(courses).where(eq(courses.id, d.courseId));
  const enrolled = (await db.select({ id: userCourses.userId }).from(userCourses).where(eq(userCourses.courseId, d.courseId))).map((r) => r.id);
  const told = await withFullAccess(enrolled);
  await notify(told, { kind: "paper", title: `New flashcards: ${course.code}`, body: `${d.title} · ${n} card${n === 1 ? "" : "s"} to revise.`, url: `/study?course=${d.courseId}` });
  return c.json({ ok: true, told: told.length });
});

/** POST /admin/cards/:id/unpublish — hides the deck. Students' progress is kept for when it returns. */
adminCardRoutes.post("/:id/unpublish", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  if (d.status !== "published") fail(409, "This deck isn't published");
  await db.update(cardDecks).set({ status: "in_review", updatedAt: new Date() }).where(eq(cardDecks.id, d.id));
  return c.json({ ok: true });
});

/** POST /admin/cards/:id/retry — makes the cards again from the same files, replacing what's there. */
adminCardRoutes.post("/:id/retry", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  if (!d.files.length) fail(409, "This deck has no material to read");
  if (d.publishedAt) fail(409, "Students already use this deck. Upload the material as a new deck instead.");
  if (d.status === "processing" && !stalled(d)) fail(409, "The cards are already being made");
  await db.update(cardDecks).set({ status: "processing", error: null, log: [], progress: null, updatedAt: new Date() }).where(eq(cardDecks.id, d.id));
  startCardMaking(d.id);
  return c.json({ ok: true }, 202);
});

adminCardRoutes.delete("/:id", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  if (d.status === "published") fail(409, "Unpublish the deck before deleting it");
  await db.delete(cardDecks).where(eq(cardDecks.id, d.id));
  return c.json({ ok: true });
});

/* ── Cards ── */

const CardBody = z
  .object({
    kind: z.enum(["basic", "cloze"]),
    front: z.string().trim().min(1, "Write the front of the card").max(1000),
    back: z.string().trim().max(1000).default(""),
    concept: z.string().trim().max(80).nullish().transform((v) => v || null),
  })
  .refine((b) => b.kind !== "cloze" || hasCloze(b.front), { message: "Put the words to hide in [[double brackets]]", path: ["front"] })
  .refine((b) => b.kind !== "basic" || !!b.back, { message: "Write the answer", path: ["back"] });

adminCardRoutes.post("/:id/cards", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  if (d.status === "processing") fail(409, "The cards are still being made");
  const body = parse(CardBody, await c.req.json());
  const [last] = await db.select({ at: max(cards.position) }).from(cards).where(eq(cards.deckId, d.id));
  const [card] = await db.insert(cards).values({ ...body, deckId: d.id, position: (last?.at ?? -1) + 1 }).returning({ id: cards.id });
  return c.json({ id: card.id }, 201);
});

/** Fixing a card keeps every student's place with it. */
adminCardRoutes.patch("/:id/cards/:cardId", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  const body = parse(CardBody, await c.req.json());
  const [row] = await db.update(cards).set({ ...body, updatedAt: new Date() }).where(and(eq(cards.id, c.req.param("cardId")), eq(cards.deckId, d.id))).returning({ id: cards.id });
  if (!row) fail(404, "Card not found");
  return c.json({ ok: true });
});

adminCardRoutes.delete("/:id/cards/:cardId", async (c) => {
  const d = await deckFor(c.get("user"), c.req.param("id"));
  const left = await db.$count(cards, eq(cards.deckId, d.id));
  if (d.status === "published" && left <= 1) fail(409, "Unpublish the deck before removing its last card");
  await db.delete(cards).where(and(eq(cards.id, c.req.param("cardId")), eq(cards.deckId, d.id)));
  return c.json({ ok: true });
});
