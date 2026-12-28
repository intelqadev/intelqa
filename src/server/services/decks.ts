import { eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail } from "../lib/http";
import { notify } from "./notify";
import { withFullAccess } from "./premium";

const { cardDecks, cards, courses, userCourses } = schema;

type Deck = typeof cardDecks.$inferSelect;

/**
 * Puts a deck in front of students. The course's Premium students hear about a deck once, the first
 * time it goes live; partner notes are also marked live in the review queue.
 */
export async function publishDeck(d: Deck) {
  if (d.status === "processing") fail(409, "The cards are still being made");
  if (d.status === "published") return { told: 0 };
  const n = await db.$count(cards, eq(cards.deckId, d.id));
  if (!n) fail(422, "Add at least one card first");
  await db
    .update(cardDecks)
    .set({ status: "published", error: null, publishedAt: d.publishedAt ?? new Date(), updatedAt: new Date(), ...(d.reviewStatus ? { reviewStatus: "live" as const, adminComment: null } : {}) })
    .where(eq(cardDecks.id, d.id));
  if (d.publishedAt) return { told: 0 };

  const [course] = await db.select({ code: courses.code }).from(courses).where(eq(courses.id, d.courseId));
  const enrolled = (await db.select({ id: userCourses.userId }).from(userCourses).where(eq(userCourses.courseId, d.courseId))).map((r) => r.id);
  const told = await withFullAccess(enrolled);
  await notify(told, { kind: "paper", title: `New flashcards: ${course.code}`, body: `${d.title} · ${n} card${n === 1 ? "" : "s"} to revise.`, url: `/study?course=${d.courseId}` });
  return { told: told.length };
}
