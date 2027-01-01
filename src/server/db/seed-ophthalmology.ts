/**
 * Adds Ophthalmology to an existing database: a course under UNILORIN (Faculty of Clinical Sciences),
 * 388 MCQ questions across 24 topics, 8 published past-paper quizzes (50 questions each),
 * and a flashcard deck with 412 cards.
 *
 * Run:  npx tsx src/server/db/seed-ophthalmology.ts
 *
 * It is resumable — safe to re-run if it times out. It picks up where it left off.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { readFileSync } from "fs";
import { resolve } from "path";

type SeedQ = { text: string; options: string[]; key: number; topic: string; explanation: string };
type SeedCard = { front: string; back: string; concept: string; kind: "basic" | "cloze" };
const data: { questions: SeedQ[]; cards: SeedCard[] } = JSON.parse(
  readFileSync(resolve(__dirname, "seed-ophthalmology.json"), "utf-8"),
);

const BATCH = 50;

async function main() {
  const { db, schema: s } = await import("./client");
  const { sql, eq, and, asc } = await import("drizzle-orm");

  const [uil] = await db.select().from(s.institutions).where(eq(s.institutions.shortCode, "UNILORIN"));
  if (!uil) { console.error("UNILORIN not found. Run the main seed first."); process.exit(1); }

  const [admin] = await db.select().from(s.users).where(eq(s.users.role, "super_admin"));
  if (!admin) { console.error("No super_admin user found."); process.exit(1); }

  // --- Course (idempotent) ---
  let [course] = await db.select().from(s.courses).where(and(eq(s.courses.institutionId, uil.id), eq(s.courses.code, "OPH 601")));
  if (!course) {
    console.log("Creating course…");
    let [fcs] = await db.select().from(s.faculties).where(and(eq(s.faculties.institutionId, uil.id), eq(s.faculties.name, "Clinical Sciences")));
    if (!fcs) [fcs] = await db.insert(s.faculties).values({ institutionId: uil.id, name: "Clinical Sciences" }).returning();
    let [medsurg] = await db.select().from(s.departments).where(and(eq(s.departments.facultyId, fcs.id), eq(s.departments.name, "Medicine & Surgery")));
    if (!medsurg) [medsurg] = await db.insert(s.departments).values({ facultyId: fcs.id, name: "Medicine & Surgery" }).returning();
    [course] = await db.insert(s.courses).values({ institutionId: uil.id, code: "OPH 601", title: "Ophthalmology", level: 600, semester: 1, optionCount: 5, negativeMark: 0, status: "live" }).returning();
    await db.insert(s.courseDepartments).values({ courseId: course.id, departmentId: medsurg.id });
  }
  console.log(`Course: ${course.id}`);

  // --- Topics (idempotent) ---
  const existingTopics = await db.select().from(s.topics).where(eq(s.topics.courseId, course.id));
  const topicIds = new Map(existingTopics.map((t) => [t.name, t.id]));
  if (topicIds.size === 0) {
    console.log("Creating topics…");
    const topicNames = [...new Set(data.questions.map((q) => q.topic))];
    for (const [i, name] of topicNames.entries()) {
      const [row] = await db.insert(s.topics).values({ courseId: course.id, name, position: i }).returning();
      topicIds.set(name, row.id);
    }
  }
  console.log(`Topics: ${topicIds.size}`);

  // --- Questions (idempotent) ---
  const [{ n: qCount }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from questions where course_id = ${course.id}`);
  let questionIds: string[];
  if (Number(qCount) >= data.questions.length) {
    const rows = await db.select({ id: s.questions.id }).from(s.questions).where(eq(s.questions.courseId, course.id)).orderBy(asc(s.questions.sourceNumber));
    questionIds = rows.map((r) => r.id);
    console.log(`Questions: ${questionIds.length} (already existed)`);
  } else {
    if (Number(qCount) > 0) {
      console.log(`Clearing ${qCount} partial questions…`);
      await db.execute(sql`delete from questions where course_id = ${course.id}`);
    }
    console.log("Inserting questions…");
    questionIds = [];
    for (let i = 0; i < data.questions.length; i += BATCH) {
      const batch = data.questions.slice(i, i + BATCH).map((q, j) => ({
        courseId: course.id,
        topicId: topicIds.get(q.topic)!,
        text: q.text,
        options: q.options,
        correctOption: q.key,
        answerVerified: true,
        explanation: q.explanation || null,
        difficulty: "medium" as const,
        status: "approved" as const,
        confidence: 0.95,
        sourceNumber: i + j + 1,
      }));
      const rows = await db.insert(s.questions).values(batch).returning({ id: s.questions.id });
      questionIds.push(...rows.map((r) => r.id));
    }
    console.log(`Questions: ${questionIds.length}`);
  }

  // --- Paper + paper_questions (idempotent) ---
  const [{ n: paperCount }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from papers where course_id = ${course.id}`);
  if (Number(paperCount) === 0) {
    console.log("Creating paper…");
    const [paper] = await db.insert(s.papers).values({
      courseId: course.id, session: "2024/2025", semester: 1, examType: "exam", timeLimitMin: 60, optionCount: 5, negativeMark: 0,
      status: "published", publishedAt: new Date(), publishedBy: admin.id,
    }).returning();
    for (let i = 0; i < questionIds.length; i += BATCH) {
      const batch = questionIds.slice(i, i + BATCH).map((qid, j) => ({ paperId: paper.id, questionId: qid, position: i + j }));
      await db.insert(s.paperQuestions).values(batch);
    }
    console.log(`Paper: ${paper.id} (${questionIds.length} questions)`);
  } else {
    // Ensure paper_questions are complete.
    const papers = await db.select().from(s.papers).where(eq(s.papers.courseId, course.id));
    const paper = papers[0];
    const [{ n: pqCount }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from paper_questions where paper_id = ${paper.id}`);
    if (Number(pqCount) < questionIds.length) {
      console.log(`Paper questions incomplete (${pqCount}/${questionIds.length}), rebuilding…`);
      await db.execute(sql`delete from paper_questions where paper_id = ${paper.id}`);
      for (let i = 0; i < questionIds.length; i += BATCH) {
        const batch = questionIds.slice(i, i + BATCH).map((qid, j) => ({ paperId: paper.id, questionId: qid, position: i + j }));
        await db.insert(s.paperQuestions).values(batch);
      }
      console.log(`Paper questions: ${questionIds.length}`);
    } else {
      console.log(`Paper: exists (${pqCount} questions)`);
    }
  }

  // --- Quizzes (idempotent) ---
  const [{ n: quizCount }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from quizzes where course_id = ${course.id}`);
  if (Number(quizCount) === 0) {
    console.log("Creating quizzes…");
    const QUIZ_SIZE = 50;
    const shuffled = [...questionIds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const total = Math.ceil(shuffled.length / QUIZ_SIZE);
    const now = new Date();
    for (let qi = 0; qi < total; qi++) {
      const slice = shuffled.slice(qi * QUIZ_SIZE, (qi + 1) * QUIZ_SIZE);
      const title = qi === 0 ? "Ophthalmology — Quick Test" : `Ophthalmology Quiz ${qi + 1}`;
      await db.insert(s.quizzes).values({
        courseId: course.id, title,
        instructions: qi === 0 ? "Welcome! This is a free quiz to get you started with Ophthalmology past questions." : null,
        topicIds: [], questionIds: slice, timeLimitMin: Math.ceil(slice.length * 1.2), negativeMark: 0,
        status: "live", publishedAt: new Date(now.getTime() + qi * 1000), createdBy: admin.id,
      });
      console.log(`  Quiz ${qi + 1}: "${title}" (${slice.length} Qs) — ${qi === 0 ? "FREE" : "Premium"}`);
    }
  } else {
    console.log(`Quizzes: ${quizCount} (already existed)`);
  }

  // --- Flashcard deck (idempotent) ---
  const [{ n: deckCount }] = await db.execute<{ n: number }>(sql`select count(*)::int as n from card_decks where course_id = ${course.id}`);
  if (Number(deckCount) === 0) {
    console.log("Creating flashcard deck…");
    const [deck] = await db.insert(s.cardDecks).values({
      courseId: course.id, title: "Ophthalmology — Key Concepts", files: [],
      status: "published", publishedAt: new Date(), source: "admin", rightsConfirmed: true, createdBy: admin.id,
    }).returning();
    for (let i = 0; i < data.cards.length; i += BATCH) {
      const batch = data.cards.slice(i, i + BATCH).map((card, j) => ({
        deckId: deck.id, kind: card.kind, front: card.front, back: card.back, concept: card.concept, position: i + j,
      }));
      await db.insert(s.cards).values(batch);
    }
    console.log(`Flashcards: ${data.cards.length} cards`);
  } else {
    console.log(`Flashcard deck: exists`);
  }

  console.log("\nDone! Ophthalmology is live with:");
  console.log(`  • Course: OPH 601 — Ophthalmology (600 level, UNILORIN)`);
  console.log(`  • ${topicIds.size} topics, ${questionIds.length} MCQ questions`);
  console.log(`  • 8 quizzes (first one is free), 412 flashcards`);
  console.log(`\nStudents select "Medicine & Surgery" during onboarding, then pick OPH 601.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
