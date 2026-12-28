import type { Mode } from "@/shared/game";

export type Level = { n: number; name: string; xp: number; next: { n: number; name: string; xp: number } | null; toNext: number };

export type Streak = {
  current: number;
  best: number;
  freezes: number;
  practisedToday: boolean;
  endsAt: string | null;
  multiplier: number;
  totalXp: number;
  questionsAnswered: number;
  accuracy: number | null;
};

export type Me = {
  id: string;
  phone: string | null;
  email: string | null;
  firstName: string | null;
  surname: string | null;
  displayName: string | null;
  initials: string;
  pendingDisplayName: string | null;
  role: "student" | "content_admin" | "super_admin";
  onboarded: boolean;
  /** False until the account has a password; older cached profiles may not have it. */
  passwordSet?: boolean;
  hiddenFromBoards: boolean;
  /** Course codes whose sessions were held for fair-play review (E13). */
  heldIn?: string[];
  level: number | null;
  inviteCode: string | null;
  institution: { id: string; name: string; shortCode: string } | null;
  department: { id: string; name: string } | null;
  courses: { id: string; code: string; title: string; status: string; /** Published papers. */ papers: number; /** Added after setup. */ added?: boolean }[];
  /** Courses added after setup, and the limit. Older cached profiles may not have it. */
  addedCourses?: { used: number; max: number };
  streak: Streak;
  xp: { total: number; level: Level };
  badges: { key: string; name: string; sub: string; glyph: string; earned: boolean }[];
  /** `trial`: a free account's questions, which don't refill each day. */
  ask: { used: number; remaining: number; limit?: number; trial?: boolean };
  /** Older cached profiles may not have it; treat that as everything open. */
  premium?: { full: boolean; until: string | null; limitsOn: boolean; /** Free drills left today; null when unlimited. */ drillsLeft: number | null; /** The plan on sale on the student's path. */ plan?: PremiumPlanBrief | null };
  notify: { streak: boolean; papers: boolean; daily: boolean };
  unread: number;
  /* Paths and partners. Optional: older cached profiles don't have them. */
  path?: StudyPath | null;
  /** Professional level, e.g. "Foundation". */
  stage?: string | null;
  diet?: { id: string; name: string; startsOn: string; weeksAway: number } | null;
  /** JAMB exam day, YYYY-MM-DD. */
  examDate?: string | null;
  countdown?: { label: string; days: number } | null;
  partner?: { kind: PartnerKind; name: string; initials: string; area: string | null; shareScores: boolean | null } | null;
  ambassador?: { partnerId: string; code: string; status: PartnerStatus } | null;
  centreRole?: { partnerId: string; role: "owner" | "tutor" } | null;
};

export type StudyPath = "university" | "jamb" | "professional";
export type PartnerKind = "centre" | "ambassador";
export type PartnerStatus = "invited" | "setting_up" | "live" | "paused";

/** The plan on sale to the student, on Me.premium.plan. */
export type PremiumPlanBrief = { id: string; label: string; priceNaira: number; endsOn: string };

/** GET /premium. */
export type PremiumPage = {
  full: boolean;
  until: string | null;
  limitsOn: boolean;
  active: { until: string; label: string } | null;
  plan: { id: string; name: string; label: string; description: string | null; priceNaira: number; endsOn: string } | null;
  notOnSale: boolean;
  partner: { name: string; initials: string } | null;
  canAddPartner: boolean;
  discount: { code: string; label: string; percentOff: number | null; nairaOff: number | null; priceNaira: number; endsAt: string | null } | null;
  discountError?: string | null;
  renew: { due: boolean; nextPlans: PremiumPlanBrief[] };
  canPay: boolean;
  needsEmail: boolean;
  lastPayment?: { amountNaira: number; paidAt: string | null; reference: string } | null;
};

/** GET /public/partner/:code. */
export type PublicPartner = {
  code: string;
  kind: PartnerKind;
  name: string;
  area: string | null;
  logoUrl: string | null;
  initials: string;
  stage?: string;
  path: StudyPath | null;
  live: boolean;
  paused: boolean;
};

/** GET /public/discount/:code. */
export type PublicDiscount = { code: string; label: string; percentOff: number | null; nairaOff: number | null; path: StudyPath | null; endsAt: string | null; valid: boolean; reason?: string };

export type ScorecardAttempt = { id: string; at: string; course: string; mode: string; title: string; score: number; total: number; pct: number; right: number; wrong: number; skipped: number; seconds: number };

/** One student's record, as the student, their centre and IntelQA see it. */
export type Scorecard = {
  student: { id: string; name: string; initials: string; path: string | null; stage: string | null; level: number | null; institution: string | null };
  average: number | null;
  tests: number;
  trend: "up" | "down" | "flat" | "few";
  trendPoints: number;
  secondsPerQuestion: number | null;
  last10: { at: string; pct: number }[];
  /** Weakest first. */
  topics: { name: string; course: string; pct: number; answered: number }[];
  attempts: ScorecardAttempt[];
  lastActive: string | null;
  streak?: number;
  subtitle?: string | null;
};

/** One test, question by question. Letters are in the paper's own order. */
export type AttemptDetail = {
  attempt: ScorecardAttempt;
  topics: { name: string; right: number; total: number }[];
  questions: { n: number; prompt: string; picked: string | null; correct: string | null; right: boolean; pickedText: string | null; correctText: string | null; topic: string | null }[];
};

export type Rank = { rank: number; total: number } | null;

export type StreakMoment =
  | { kind: "freeze"; on: string; days: number; freezesLeft: number }
  | { kind: "lost"; on: string; days: number; best: number };

export type Home = {
  moment: StreakMoment | null;
  unread: number;
  firstName: string | null;
  streak: Streak;
  xp: { total: number; level: Level };
  resume: { id: string; mode: Mode; courseCode: string; session: string | null; answered: number; total: number; deadlineAt: string | null } | null;
  daily: { courseId: string; courseCode: string; played: number; mine: { attemptId: string; score: number | null; timeTakenSec: number | null } | null; resetsAt: string } | null;
  courses: { id: string; code: string; title: string; status: string; papers: number; /** Live quizzes. */ quizzes: number; courseScore: number | null; rankedAttempts: number; rank: Rank; /** Places gained (+) or lost (−) this Lagos week; null with no snapshot. */ moved: number | null; /** Estimated size of the offline download. */ offlineBytes: number }[];
  firstTime: boolean;
  /** The next quiz to sit in each course, up to three. */
  quizzes: StudentQuiz[];
  /** Live quizzes the student hasn't sat yet, across all their courses. */
  quizzesLeft: number;
};

/** A quiz set by a course admin, as a student sees it. */
export type StudentQuiz = {
  id: string;
  title: string;
  instructions: string | null;
  course: { id: string; code: string; title: string };
  questions: number;
  timeLimitMin: number;
  negativeMark: number;
  status: "live" | "closed";
  closesAt: string | null;
  publishedAt: string | null;
  /** Finished sittings by this student. */
  sittings: number;
  best: number | null;
  lastAttemptId: string | null;
  openAttemptId: string | null;
  /** Needs Premium to start. */
  locked?: boolean;
};

/** A course with flashcards, and what's waiting in it today. */
export type CardCourse = { id: string; code: string; title: string; decks: number; cards: number; seen: number; due: number; fresh: number };

export type CoursePage = {
  course: { id: string; code: string; title: string; optionCount: number; negativeMark: number; status: string };
  courseScore: number | null;
  rankedAttempts: number;
  rank: Rank;
  /** Live quizzes in the course. */
  quizzes: number;
  /** Checked questions available for drills. */
  questions: number;
  mistakes: number;
  topics: { id: string; name: string; questions: number; mastery: number | null }[];
  papers: { id: string; session: string; examType: string; timeLimitMin: number; optionCount: number; negativeMark: number; questions: number; best: number | null; tried: boolean }[];
};

export type SessionQuestion = {
  id: string;
  text: string;
  options: { key: number; text: string }[];
  imageUrl: string | null;
  imageAlt: string | null;
  imageBytes: number | null;
  topicId: string | null;
};

export type Session = {
  id: string;
  mode: Mode;
  course: { id: string; code: string; title: string };
  paper: { id: string; session: string; examType: string; optionCount: number } | null;
  quiz?: { id: string; title: string } | null;
  negativeMark: number;
  startedAt: string;
  deadlineAt: string | null;
  serverNow: string;
  submittedAt: string | null;
  instantFeedback: boolean;
  questions: SessionQuestion[];
  answers: { questionId: string; choice: number | null; flagged: boolean; timeSpentMs: number }[];
  /** Set on sessions running from a downloaded course. */
  offlineClientId?: string;
};

export type ReviewQuestion = {
  id: string;
  text: string;
  options: string[];
  correctOption: number | null;
  answerVerified: boolean;
  explanation: string | null;
  trap: string | null;
  workedSteps: string[] | null;
  imageUrl: string | null;
  imageAlt: string | null;
  topicId: string | null;
};

export type GradeResult = {
  attemptId: string;
  score: number;
  maxScore: number;
  percent: number;
  correct: number;
  wrong: number;
  skipped: number;
  timeTakenSec: number;
  xp: { earned: number; multiplier: number; streak: number };
  flagged: boolean;
  countsForBoard: boolean;
  rank: { before: number | null; after: number | null; total: number | null } | null;
  newBadges: string[];
  xpBefore: number;
  totalXp: number;
};

export type Result = {
  id: string;
  mode: Mode;
  course: { id: string; code: string; title: string };
  paperId: string | null;
  quizId?: string | null;
  score: number;
  maxScore: number;
  percent: number;
  correct: number;
  wrong: number;
  skipped: number;
  negativeMark: number;
  timeTakenSec: number;
  xpEarned: number;
  autoSubmitted: boolean;
  flagged: boolean;
  reviewStatus: string;
  offline: boolean;
  rank: { position: number; total: number; ahead: { name: string; gap: number } | null } | null;
  rankedAttempts: number;
  breakdown: { topicId: string | null; name: string; correct: number; total: number }[];
  /** Topics a free account doesn't see. */
  topicsHidden?: number;
};

export type ReviewItem = {
  number: number;
  chosen: number | null;
  correct: boolean;
  flagged: boolean;
  bookmarked: boolean;
  topicName: string | null;
  question: ReviewQuestion;
};

export type BoardRow = { rank: number; userId: string; name: string; value: number; extra?: number | null; me: boolean };
export type Board = { total: number; me: BoardRow | null; top: BoardRow[]; around: BoardRow[]; rankedBy: string; resetsAt?: string | null; date?: string };
