/**
 * Adds Part 2 (Glaucoma → General, Q646–Q1160) to the existing Ophthalmology course:
 * 462 MCQ questions across 14 new topics, more quizzes, and 540 flashcards.
 *
 * Run:  npx tsx src/server/db/seed-ophthalmology-part2.ts
 *
 * Resumable — safe to re-run.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { readFileSync } from "fs";
import { resolve } from "path";

type SeedQ = { qnum: number; topic: string; stem: string; options: string[]; correct: number; explanation: string };
type SeedCard = { type: "basic" | "cloze"; front?: string; back?: string; text?: string };
const data: { questions: SeedQ[]; flashcards: SeedCard[] } = JSON.parse(
  readFileSync(resolve(__dirname, "seed-ophthalmology-part2.json"), "utf-8"),
);

const BATCH = 50;

async function main() {
  const { db, schema: s } = await import("./client");
  const { sql, eq, and, asc } = await import("drizzle-orm");

  const [course] = await db.select().from(s.courses).where(eq(s.courses.code, "OPH 601"));
  if (!course) { console.error("OPH 601 not found. Run the Part 1 seed first."); process.exit(1); }
  console.log(`Course: ${course.id}`);

  const [admin] = await db.select().from(s.users).where(eq(s.users.role, "super_admin"));
  if (!admin) { console.error("No super_admin user found."); process.exit(1); }

  // --- Topics (add only new ones) ---
  const existingTopics = await db.select().from(s.topics).where(eq(s.topics.courseId, course.id));
  const topicIds = new Map(existingTopics.map((t) => [t.name, t.id]));
  const maxPosition = existingTopics.reduce((max, t) => Math.max(max, t.position ?? 0), 0);
  const newTopicNames = [...new Set(data.questions.map((q) => q.topic))].filter((n) => !topicIds.has(n));
  if (newTopicNames.length > 0) {
    console.log(`Creating ${newTopicNames.length} new topics…`);
    for (const [i, name] of newTopicNames.entries()) {
      const [row] = await db.insert(s.topics).values({ courseId: course.id, name, position: maxPosition + i + 1 }).returning();
      topicIds.set(name, row.id);
    }
  }
  console.log(`Topics: ${topicIds.size} total`);

  // --- Questions (add Part 2 only, keyed by sourceNumber ≥ 646) ---
  const [{ n: part2Count }] = await db.execute<{ n: number }>(
    sql`select count(*)::int as n from questions where course_id = ${course.id} and source_number >= 646`,
  );
  let part2QuestionIds: string[];
  if (Number(part2Count) >= data.questions.length) {
    const rows = await db.select({ id: s.questions.id }).from(s.questions)
      .where(and(eq(s.questions.courseId, course.id), sql`source_number >= 646`))
      .orderBy(asc(s.questions.sourceNumber));
    part2QuestionIds = rows.map((r) => r.id);
    console.log(`Part 2 questions: ${part2QuestionIds.length} (already existed)`);
  } else {
    if (Number(part2Count) > 0) {
      console.log(`Clearing ${part2Count} partial Part 2 questions…`);
      await db.execute(sql`delete from questions where course_id = ${course.id} and source_number >= 646`);
    }
    console.log("Inserting Part 2 questions…");
    part2QuestionIds = [];
    for (let i = 0; i < data.questions.length; i += BATCH) {
      const batch = data.questions.slice(i, i + BATCH).map((q) => ({
        courseId: course.id,
        topicId: topicIds.get(q.topic)!,
        text: q.stem,
        options: q.options,
        correctOption: q.correct,
        answerVerified: true,
        explanation: q.explanation || null,
        difficulty: "medium" as const,
        status: "approved" as const,
        confidence: 0.95,
        sourceNumber: q.qnum,
      }));
      const rows = await db.insert(s.questions).values(batch).returning({ id: s.questions.id });
      part2QuestionIds.push(...rows.map((r) => r.id));
      if ((i / BATCH) % 3 === 0) process.stdout.write(`  ${part2QuestionIds.length}/${data.questions.length}\r`);
    }
    console.log(`Part 2 questions: ${part2QuestionIds.length}`);
  }

  // --- Add Part 2 to the paper ---
  const papers = await db.select().from(s.papers).where(eq(s.papers.courseId, course.id));
  if (papers.length > 0) {
    const paper = papers[0];
    const [{ n: pqCount }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from paper_questions where paper_id = ${paper.id}`);
    const allQs = await db.select({ id: s.questions.id }).from(s.questions).where(eq(s.questions.courseId, course.id)).orderBy(asc(s.questions.sourceNumber));
    if (Number(pqCount) < allQs.length) {
      console.log(`Updating paper with all ${allQs.length} questions…`);
      await db.execute(sql`delete from paper_questions where paper_id = ${paper.id}`);
      const allIds = allQs.map((r) => r.id);
      for (let i = 0; i < allIds.length; i += BATCH) {
        const batch = allIds.slice(i, i + BATCH).map((qid, j) => ({ paperId: paper.id, questionId: qid, position: i + j }));
        await db.insert(s.paperQuestions).values(batch);
      }
      console.log(`Paper: ${allIds.length} questions total`);
    } else {
      console.log(`Paper: ${pqCount} questions (up to date)`);
    }
  }

  // --- More quizzes from Part 2 questions ---
  const [{ n: quizCount }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from quizzes where course_id = ${course.id}`);
  const existingQuizCount = Number(quizCount);
  const QUIZ_SIZE = 50;
  const expectedNewQuizzes = Math.ceil(part2QuestionIds.length / QUIZ_SIZE);
  if (existingQuizCount < 8 + expectedNewQuizzes) {
    console.log("Creating Part 2 quizzes…");
    const shuffled = [...part2QuestionIds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const now = new Date();
    let created = 0;
    for (let qi = 0; qi < expectedNewQuizzes; qi++) {
      const quizNum = existingQuizCount + qi + 1;
      const slice = shuffled.slice(qi * QUIZ_SIZE, (qi + 1) * QUIZ_SIZE);
      if (slice.length === 0) break;
      const title = `Ophthalmology Quiz ${quizNum}`;
      await db.insert(s.quizzes).values({
        courseId: course.id, title,
        topicIds: [], questionIds: slice, timeLimitMin: Math.ceil(slice.length * 1.2), negativeMark: 0,
        status: "live", publishedAt: new Date(now.getTime() + (quizNum) * 1000), createdBy: admin.id,
      });
      created++;
      console.log(`  Quiz ${quizNum}: "${title}" (${slice.length} Qs)`);
    }
    console.log(`Created ${created} new quizzes`);
  } else {
    console.log(`Quizzes: ${quizCount} (already enough)`);
  }

  // --- More flashcards ---
  const decks = await db.select().from(s.cardDecks).where(eq(s.cardDecks.courseId, course.id));
  const existingDeck = decks[0];
  const [{ n: cardCount }] = await db.execute<{ n: number }>(
    sql`select count(*)::int as n from cards where deck_id = ${existingDeck?.id ?? "00000000-0000-0000-0000-000000000000"}`,
  );
  if (existingDeck && Number(cardCount) < 412 + data.flashcards.length) {
    const startPos = Number(cardCount);
    console.log(`Adding ${data.flashcards.length} Part 2 flashcards (starting at position ${startPos})…`);
    for (let i = 0; i < data.flashcards.length; i += BATCH) {
      const batch = data.flashcards.slice(i, i + BATCH).map((card, j) => ({
        deckId: existingDeck.id,
        kind: card.type as "basic" | "cloze",
        front: card.front ?? "",
        back: card.back ?? "",
        concept: card.text ?? card.front ?? "",
        position: startPos + i + j,
      }));
      await db.insert(s.cards).values(batch);
    }
    console.log(`Flashcards: ${data.flashcards.length} added (${startPos + data.flashcards.length} total)`);
  } else if (!existingDeck) {
    console.log("Creating new flashcard deck for Part 2…");
    const [deck] = await db.insert(s.cardDecks).values({
      courseId: course.id, title: "Ophthalmology — Part 2", files: [],
      status: "published", publishedAt: new Date(), source: "admin", rightsConfirmed: true, createdBy: admin.id,
    }).returning();
    for (let i = 0; i < data.flashcards.length; i += BATCH) {
      const batch = data.flashcards.slice(i, i + BATCH).map((card, j) => ({
        deckId: deck.id,
        kind: card.type as "basic" | "cloze",
        front: card.front ?? "",
        back: card.back ?? "",
        concept: card.text ?? card.front ?? "",
        position: i + j,
      }));
      await db.insert(s.cards).values(batch);
    }
    console.log(`Flashcards: ${data.flashcards.length} cards in new deck`);
  } else {
    console.log(`Flashcards: ${cardCount} (already includes Part 2)`);
  }

  const totalQs = await db.execute<{ n: number }>(sql`select count(*)::int as n from questions where course_id = ${course.id}`);
  const totalQuizzes = await db.execute<{ n: number }>(sql`select count(*)::int as n from quizzes where course_id = ${course.id}`);
  console.log("\nDone! Ophthalmology updated with Part 2:");
  console.log(`  • ${Number(totalQs[0].n)} total questions (Parts 1 + 2)`);
  console.log(`  • ${topicIds.size} topics`);
  console.log(`  • ${Number(totalQuizzes[0].n)} quizzes`);
  console.log(`  • ${data.flashcards.length} new flashcards added`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
