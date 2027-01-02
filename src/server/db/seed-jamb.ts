/**
 * Seeds JAMB past questions into the database.
 * Creates a JAMB institution (kind: 'jamb'), courses for each subject,
 * questions, quizzes, and flashcard decks.
 *
 * Run:  npx tsx src/server/db/seed-jamb.ts
 *
 * Resumable — safe to re-run. It picks up where it left off.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { readFileSync } from "fs";
import { resolve } from "path";

type SeedQ = { text: string; options: string[]; key: number; topic: string };
type CourseData = { code: string; title: string; optionCount: number; questions: SeedQ[] };
const data: { courses: CourseData[] } = JSON.parse(
  readFileSync(resolve(__dirname, "seed-jamb.json"), "utf-8"),
);

const BATCH = 50;

async function main() {
  const { db, schema: s } = await import("./client");
  const { sql, eq, and, asc } = await import("drizzle-orm");

  // --- JAMB institution (idempotent) ---
  let [jamb] = await db.select().from(s.institutions).where(eq(s.institutions.shortCode, "JAMB"));
  if (!jamb) {
    console.log("Creating JAMB institution…");
    [jamb] = await db.insert(s.institutions).values({
      name: "Joint Admissions and Matriculation Board",
      shortCode: "JAMB",
      status: "live",
      kind: "jamb",
    }).returning();
  }
  console.log(`JAMB institution: ${jamb.id}`);

  const [admin] = await db.select().from(s.users).where(eq(s.users.role, "super_admin"));
  if (!admin) { console.error("No super_admin user found."); process.exit(1); }

  for (const courseData of data.courses) {
    console.log(`\n--- ${courseData.title} (${courseData.code}) ---`);

    // --- Course (idempotent) ---
    let [course] = await db.select().from(s.courses).where(
      and(eq(s.courses.institutionId, jamb.id), eq(s.courses.code, courseData.code)),
    );
    if (!course) {
      console.log("Creating course…");
      [course] = await db.insert(s.courses).values({
        institutionId: jamb.id,
        code: courseData.code,
        title: courseData.title,
        level: 0,
        semester: 1,
        optionCount: courseData.optionCount,
        negativeMark: 0,
        status: "live",
        freeTrial: true,
      }).returning();
    }
    console.log(`Course: ${course.id}`);

    // --- Topics (idempotent) ---
    const existingTopics = await db.select().from(s.topics).where(eq(s.topics.courseId, course.id));
    const topicIds = new Map(existingTopics.map((t) => [t.name, t.id]));
    if (topicIds.size === 0) {
      console.log("Creating topics…");
      const topicNames = [...new Set(courseData.questions.map((q) => q.topic))];
      for (const [i, name] of topicNames.entries()) {
        const [row] = await db.insert(s.topics).values({ courseId: course.id, name, position: i }).returning();
        topicIds.set(name, row.id);
      }
    }
    console.log(`Topics: ${topicIds.size}`);

    // --- Questions (idempotent) ---
    const [{ n: qCount }] = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from questions where course_id = ${course.id}`,
    );
    let questionIds: string[];
    if (Number(qCount) >= courseData.questions.length) {
      const rows = await db.select({ id: s.questions.id }).from(s.questions)
        .where(eq(s.questions.courseId, course.id)).orderBy(asc(s.questions.sourceNumber));
      questionIds = rows.map((r) => r.id);
      console.log(`Questions: ${questionIds.length} (already existed)`);
    } else {
      if (Number(qCount) > 0) {
        console.log(`Clearing ${qCount} partial questions…`);
        await db.execute(sql`delete from questions where course_id = ${course.id}`);
      }
      console.log("Inserting questions…");
      questionIds = [];
      for (let i = 0; i < courseData.questions.length; i += BATCH) {
        const batch = courseData.questions.slice(i, i + BATCH).map((q, j) => ({
          courseId: course.id,
          topicId: topicIds.get(q.topic)!,
          text: q.text,
          options: q.options,
          correctOption: q.key,
          answerVerified: true,
          difficulty: "medium" as const,
          status: "approved" as const,
          confidence: 0.9,
          sourceNumber: i + j + 1,
        }));
        const rows = await db.insert(s.questions).values(batch).returning({ id: s.questions.id });
        questionIds.push(...rows.map((r) => r.id));
        if (i % 200 === 0 && i > 0) console.log(`  ${i}/${courseData.questions.length}…`);
      }
      console.log(`Questions: ${questionIds.length}`);
    }

    // --- Quizzes (idempotent) ---
    const [{ n: quizCount }] = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from quizzes where course_id = ${course.id}`,
    );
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
        const title = qi === 0
          ? `${courseData.title} — Quick Test`
          : `${courseData.title} Quiz ${qi + 1}`;
        await db.insert(s.quizzes).values({
          courseId: course.id,
          title,
          instructions: qi === 0 ? `Welcome! This is a free quiz to get you started with JAMB ${courseData.title} past questions.` : null,
          topicIds: [],
          questionIds: slice,
          timeLimitMin: Math.ceil(slice.length * 1.2),
          negativeMark: 0,
          status: "live",
          publishedAt: new Date(now.getTime() + qi * 1000),
          createdBy: admin.id,
        });
      }
      console.log(`Quizzes: ${total}`);
    } else {
      console.log(`Quizzes: ${quizCount} (already existed)`);
    }

    // --- Flashcard deck (idempotent) ---
    const [{ n: deckCount }] = await db.execute<{ n: number }>(
      sql`select count(*)::int as n from card_decks where course_id = ${course.id}`,
    );
    if (Number(deckCount) === 0 && questionIds.length > 0) {
      console.log("Creating flashcard deck…");
      const [deck] = await db.insert(s.cardDecks).values({
        courseId: course.id,
        title: `JAMB ${courseData.title} — Key Concepts`,
        files: [],
        status: "published",
        publishedAt: new Date(),
        source: "admin",
        rightsConfirmed: true,
        createdBy: admin.id,
      }).returning();

      const cards: { deckId: string; front: string; back: string; kind: "basic"; concept: string; position: number }[] = [];
      for (let i = 0; i < questionIds.length && cards.length < 500; i++) {
        const q = courseData.questions[i];
        if (!q || q.key == null) continue;
        cards.push({
          deckId: deck.id,
          front: q.text,
          back: q.options[q.key],
          kind: "basic",
          concept: q.topic,
          position: cards.length,
        });
      }

      for (let i = 0; i < cards.length; i += BATCH) {
        await db.insert(s.cards).values(cards.slice(i, i + BATCH));
      }
      console.log(`Flashcards: ${cards.length}`);
    } else if (Number(deckCount) > 0) {
      console.log(`Flashcard deck: exists`);
    }
  }

  console.log("\n✓ Done!");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
