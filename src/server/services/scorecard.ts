/**
 * One student's record: average, trend, speed, weakest topics and every test. One function serves the
 * student (Me), their centre (only if they agreed to share) and IntelQA admins, so all three see the same numbers.
 */
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail } from "../lib/http";
import { initials } from "../lib/names";
import { stageLabel } from "./partners";
import { countdownFor } from "./paths";
import { addDays, lagosDate } from "../lib/time";

const { attempts, attemptAnswers, courses, papers, quizzes, users, institutions, questions, topics, userStreaks } = schema;

export type ScorecardAttempt = {
  id: string;
  at: Date;
  course: string;
  mode: string;
  title: string;
  score: number;
  total: number;
  pct: number;
  right: number;
  wrong: number;
  skipped: number;
  seconds: number;
};

export type Scorecard = {
  student: { id: string; name: string; initials: string; path: string | null; stage: string | null; level: number | null; institution: string | null };
  average: number | null;
  tests: number;
  trend: "up" | "down" | "flat" | "few";
  trendPoints: number;
  secondsPerQuestion: number | null;
  last10: { at: Date; pct: number }[];
  topics: { name: string; course: string; pct: number; answered: number }[];
  attempts: ScorecardAttempt[];
  lastActive: Date | null;
  /** Current day streak. */
  streak: number;
  /** "ICAN Foundation, May 2027", "UTME 2027", "UNILORIN 100L". */
  subtitle: string | null;
};

/** Fewer tests than this and a trend would be noise. */
const TREND_MIN_TESTS = 4;
/** A move smaller than this many points reads as steady. */
const FLAT_POINTS = 3;
const MAX_ATTEMPTS = 200;

const MODE_TITLES: Record<string, string> = {
  drill: "Drill",
  topic: "Topic practice",
  retry: "Retry mistakes",
  daily: "Daily quiz",
  challenge: "Friend challenge",
};

const EXAM_TYPES: Record<string, string> = { exam: "exam", test: "test", post_utme: "Post-UTME" };

export const pctOf = (score: number | null, max: number | null) => (max ? Math.round((Math.max(0, score ?? 0) / max) * 100) : 0);

async function studentRow(userId: string) {
  const [row] = await db.select({ u: users, inst: institutions }).from(users).leftJoin(institutions, eq(institutions.id, users.institutionId)).where(eq(users.id, userId));
  if (!row) fail(404, "Student not found");
  return row;
}

function studentOf({ u, inst }: Awaited<ReturnType<typeof studentRow>>): Scorecard["student"] {
  const name = u.displayName ?? ([u.firstName, u.surname].filter(Boolean).join(" ") || "Student");
  return { id: u.id, name, initials: initials(name), path: u.path ?? (u.institutionId ? "university" : null), stage: stageLabel(u, inst) ?? u.stage, level: u.level, institution: inst?.shortCode ?? null };
}

async function finishedAttempts(userId: string, courseId?: string) {
  const rows = await db
    .select({ a: attempts, code: courses.code, session: papers.session, examType: papers.examType, quiz: quizzes.title })
    .from(attempts)
    .innerJoin(courses, eq(courses.id, attempts.courseId))
    .leftJoin(papers, eq(papers.id, attempts.paperId))
    .leftJoin(quizzes, eq(quizzes.id, attempts.quizId))
    .where(and(eq(attempts.userId, userId), isNotNull(attempts.submittedAt), courseId ? eq(attempts.courseId, courseId) : undefined))
    .orderBy(desc(attempts.submittedAt))
    .limit(MAX_ATTEMPTS);
  return rows.map(({ a, code, session, examType, quiz }): ScorecardAttempt => {
    const title = a.mode === "exam" && session ? `${session} ${EXAM_TYPES[examType ?? "exam"] ?? "exam"}` : a.mode === "quiz" && quiz ? quiz : (MODE_TITLES[a.mode] ?? "Practice");
    return {
      id: a.id,
      at: a.submittedAt!,
      course: code,
      mode: a.mode,
      title,
      score: a.score ?? 0,
      total: a.maxScore ?? a.questionIds.length,
      pct: pctOf(a.score, a.maxScore),
      right: a.correctCount ?? 0,
      wrong: a.wrongCount ?? 0,
      skipped: a.skippedCount ?? 0,
      seconds: a.timeTakenSec ?? 0,
    };
  });
}

/** Compares the latest five tests with the five before them. */
function trendOf(list: ScorecardAttempt[]): { trend: Scorecard["trend"]; points: number } {
  if (list.length < TREND_MIN_TESTS) return { trend: "few", points: 0 };
  const half = Math.min(5, Math.floor(list.length / 2));
  const mean = (xs: ScorecardAttempt[]) => xs.reduce((s, x) => s + x.pct, 0) / xs.length;
  const points = Math.round(mean(list.slice(0, half)) - mean(list.slice(half, half * 2)));
  return { trend: Math.abs(points) < FLAT_POINTS ? "flat" : points > 0 ? "up" : "down", points };
}

/** Topics the student has answered, weakest first. */
async function topicMastery(userId: string, courseId?: string) {
  const rows = await db.execute<{ name: string; course: string; answered: number; correct: number }>(sql`
    select t.name, c.code as course, count(*)::int as answered, count(*) filter (where aa.correct)::int as correct
    from ${attemptAnswers} aa
    join ${attempts} a on a.id = aa.attempt_id
    join ${questions} q on q.id = aa.question_id
    join ${topics} t on t.id = q.topic_id
    join ${courses} c on c.id = t.course_id
    where a.user_id = ${userId} and a.submitted_at is not null and aa.chosen_option is not null
      ${courseId ? sql`and a.course_id = ${courseId}` : sql``}
    group by t.id, t.name, c.code
  `);
  return Array.from(rows)
    .map((r) => ({ name: r.name, course: r.course, answered: Number(r.answered), pct: Math.round((Number(r.correct) / Math.max(1, Number(r.answered))) * 100) }))
    .sort((a, b) => a.pct - b.pct || b.answered - a.answered);
}

/** A streak counts while the last practice was today or yesterday (Lagos). */
async function streakOf(userId: string) {
  const [s] = await db.select().from(userStreaks).where(eq(userStreaks.userId, userId));
  const today = lagosDate();
  return s && (s.lastActiveDate === today || s.lastActiveDate === addDays(today, -1)) ? s.current : 0;
}

async function subtitleOf({ u, inst }: Awaited<ReturnType<typeof studentRow>>) {
  const countdown = await countdownFor(u);
  if (countdown) return countdown.label;
  const stage = stageLabel(u, inst);
  if (u.path === "professional") return stage;
  if (u.path === "jamb") return u.examDate ? `UTME ${u.examDate.slice(0, 4)}` : "UTME";
  return [inst?.shortCode, stage].filter(Boolean).join(" ") || null;
}

export async function scorecard(userId: string, opts: { courseId?: string } = {}): Promise<Scorecard> {
  const [row, list, topicRows, streak] = await Promise.all([studentRow(userId), finishedAttempts(userId, opts.courseId), topicMastery(userId, opts.courseId), streakOf(userId)]);
  const answered = list.reduce((s, a) => s + a.right + a.wrong, 0);
  const seconds = list.reduce((s, a) => s + a.seconds, 0);
  const { trend, points } = trendOf(list);
  return {
    student: studentOf(row),
    average: list.length ? Math.round(list.reduce((s, a) => s + a.pct, 0) / list.length) : null,
    tests: list.length,
    trend,
    trendPoints: points,
    secondsPerQuestion: answered ? Math.round((seconds / answered) * 10) / 10 : null,
    last10: list.slice(0, 10).reverse().map((a) => ({ at: a.at, pct: a.pct })),
    topics: topicRows,
    attempts: list,
    lastActive: list[0]?.at ?? null,
    streak,
    subtitle: await subtitleOf(row),
  };
}

/** Small numbers for lists: average, tests, trend, weakest topic, last active. */
export type Summary = { tests: number; average: number | null; trend: Scorecard["trend"]; trendPoints: number; weakest: string | null; lastActive: Date | null };

export async function scorecardSummaries(userIds: string[]) {
  if (!userIds.length) return new Map<string, Summary>();
  const rows = await db
    .select({ userId: attempts.userId, score: attempts.score, max: attempts.maxScore, at: attempts.submittedAt })
    .from(attempts)
    .where(and(inArray(attempts.userId, userIds), isNotNull(attempts.submittedAt)))
    .orderBy(desc(attempts.submittedAt));
  const weak = await db.execute<{ user_id: string; name: string; pct: number }>(sql`
    select distinct on (x.user_id) x.user_id, x.name, x.pct from (
      select a.user_id, t.name, count(*) filter (where aa.correct) * 100.0 / count(*) as pct, count(*) as n
      from ${attemptAnswers} aa join ${attempts} a on a.id = aa.attempt_id
      join ${questions} q on q.id = aa.question_id join ${topics} t on t.id = q.topic_id
      where a.user_id in ${sql`(${sql.join(userIds.map((id) => sql`${id}::uuid`), sql`, `)})`} and aa.chosen_option is not null
      group by a.user_id, t.id, t.name
      having count(*) >= 3
    ) x order by x.user_id, x.pct asc
  `);
  const weakBy = new Map(Array.from(weak).map((w) => [w.user_id, w.name]));
  const out = new Map<string, Summary>();
  for (const id of userIds) {
    const mine = rows.filter((r) => r.userId === id).map((r) => ({ pct: pctOf(r.score, r.max), at: r.at! }));
    const asAttempts = mine.map((m) => ({ pct: m.pct }) as ScorecardAttempt);
    const t = trendOf(asAttempts);
    out.set(id, {
      tests: mine.length,
      average: mine.length ? Math.round(mine.reduce((s, m) => s + m.pct, 0) / mine.length) : null,
      trend: t.trend,
      trendPoints: t.points,
      weakest: weakBy.get(id) ?? null,
      lastActive: mine[0]?.at ?? null,
    });
  }
  return out;
}

const LETTERS = "ABCDE";

/** One test, question by question (T13). Answers are shown as letters in the paper's own order. */
export async function attemptDetail(userId: string, attemptId: string) {
  const list = /^[0-9a-f-]{36}$/i.test(attemptId) ? await db.select().from(attempts).where(and(eq(attempts.id, attemptId), eq(attempts.userId, userId))) : [];
  const a = list[0];
  if (!a || !a.submittedAt) fail(404, "Test not found");
  const [summary] = (await finishedAttempts(userId, a.courseId)).filter((x) => x.id === a.id);
  const qs = await db.select({ q: questions, topic: topics.name }).from(questions).leftJoin(topics, eq(topics.id, questions.topicId)).where(inArray(questions.id, a.questionIds));
  const byId = new Map(qs.map((r) => [r.q.id, r]));
  const answers = await db.select().from(attemptAnswers).where(eq(attemptAnswers.attemptId, a.id));
  const ans = new Map(answers.map((x) => [x.questionId, x]));

  const topicTally = new Map<string, { name: string; right: number; total: number }>();
  const items = a.questionIds.flatMap((qid, i) => {
    const r = byId.get(qid);
    if (!r) return [];
    const x = ans.get(qid);
    const picked = x?.chosenOption ?? null;
    const right = !!x?.correct;
    const name = r.topic ?? "Other";
    const t = topicTally.get(name) ?? { name, right: 0, total: 0 };
    t.total++;
    if (right) t.right++;
    topicTally.set(name, t);
    return [{
      n: i + 1,
      prompt: r.q.text,
      picked: picked == null ? null : LETTERS[picked],
      correct: r.q.correctOption == null ? null : LETTERS[r.q.correctOption],
      right,
      pickedText: picked == null ? null : (r.q.options[picked] ?? null),
      correctText: r.q.correctOption == null ? null : (r.q.options[r.q.correctOption] ?? null),
      topic: r.topic,
    }];
  });
  return {
    attempt: summary,
    topics: [...topicTally.values()].sort((x, y) => x.right / x.total - y.right / y.total),
    questions: items,
  };
}
