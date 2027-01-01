import {
  pgTable as basePgTable,
  pgEnum,
  uuid,
  text,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  type AnyPgColumn,
  date,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Every table has row-level security on and no policies. The server connects as the table owner, which
 * bypasses it; Supabase's public Data API (anyone holding the app's anon key) sees nothing.
 * Always define tables with this, never drizzle's own pgTable.
 */
const pgTable = ((...args: Parameters<typeof basePgTable>) => basePgTable(...args).enableRLS()) as unknown as typeof basePgTable;

/* ───────────────────────── Enums ───────────────────────── */

export const roleEnum = pgEnum("role", ["student", "content_admin", "super_admin"]);
export const catalogStatusEnum = pgEnum("catalog_status", ["draft", "live"]);
export const uploadStatusEnum = pgEnum("upload_status", ["processing", "in_review", "published", "failed"]);
export const paperStatusEnum = pgEnum("paper_status", ["draft", "published", "unpublished"]);
export const examTypeEnum = pgEnum("exam_type", ["exam", "test", "post_utme"]);
export const questionStatusEnum = pgEnum("question_status", ["draft", "approved", "hidden"]);
export const difficultyEnum = pgEnum("difficulty", ["easy", "medium", "hard"]);
export const modeEnum = pgEnum("attempt_mode", ["exam", "drill", "topic", "retry", "daily", "challenge", "quiz"]);
export const reviewStatusEnum = pgEnum("review_status", ["none", "pending", "allowed", "rejected"]);
export const reportReasonEnum = pgEnum("report_reason", ["wrong_key", "unclear_explanation", "typo", "other"]);
export const quizStatusEnum = pgEnum("quiz_status", ["draft", "live", "closed"]);
export const paymentStatusEnum = pgEnum("payment_status", ["pending", "paid", "failed"]);
export const grantSourceEnum = pgEnum("grant_source", ["paystack", "admin"]);
export const cardKindEnum = pgEnum("card_kind", ["basic", "cloze"]);
export const reportStatusEnum = pgEnum("report_status", ["open", "resolved", "dismissed"]);
/** What a student is preparing for. One per student, switchable in Settings. */
export const pathEnum = pgEnum("study_path", ["university", "jamb", "professional"]);
export const partnerKindEnum = pgEnum("partner_kind", ["centre", "ambassador"]);
export const partnerStatusEnum = pgEnum("partner_status", ["invited", "setting_up", "live", "paused"]);
export const partnerRoleEnum = pgEnum("partner_role", ["owner", "tutor"]);
export const bankChangeStatusEnum = pgEnum("bank_change_status", ["pending", "approved", "rejected"]);
export const commissionStatusEnum = pgEnum("commission_status", ["paid", "reversed"]);
export const noteSourceEnum = pgEnum("note_source", ["admin", "centre", "ambassador"]);
export const noteReviewEnum = pgEnum("note_review", ["processing", "in_review", "live", "sent_back", "rejected", "failed"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/* ───────────────────────── Catalogue ───────────────────────── */

export const institutions = pgTable("institutions", {
  id: id(),
  name: text("name").notNull(),
  shortCode: text("short_code").notNull().unique(), // UNILORIN
  status: catalogStatusEnum("status").notNull().default("draft"),
  /** A university, JAMB itself, or a professional exam body such as ICAN. */
  kind: pathEnum("kind").notNull().default("university"),
  createdAt: createdAt(),
});

/** A sitting of a professional exam ("May 2027 diet"). Students pick one to count down to. */
export const examDiets = pgTable("exam_diets", {
  id: id(),
  institutionId: uuid("institution_id").notNull().references(() => institutions.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  createdAt: createdAt(),
});

export const faculties = pgTable("faculties", {
  id: id(),
  institutionId: uuid("institution_id").notNull().references(() => institutions.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});

export const departments = pgTable("departments", {
  id: id(),
  facultyId: uuid("faculty_id").notNull().references(() => faculties.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});

export const courses = pgTable(
  "courses",
  {
    id: id(),
    institutionId: uuid("institution_id").notNull().references(() => institutions.id, { onDelete: "cascade" }),
    code: text("code").notNull(), // GST 111
    title: text("title").notNull(),
    level: integer("level").notNull().default(100),
    semester: integer("semester").notNull().default(1),
    /** Default format for new papers: 4 = A–D, 5 = A–E. */
    optionCount: integer("option_count").notNull().default(4),
    /** Marks lost per wrong answer, e.g. 0.25. 0 = no negative marking. */
    negativeMark: real("negative_mark").notNull().default(0),
    status: catalogStatusEnum("status").notNull().default("draft"),
    /** JAMB: every candidate sits it (Use of English). */
    compulsory: boolean("compulsory").notNull().default(false),
    /** Professional papers: the level they belong to, e.g. "Foundation". */
    stage: text("stage"),
    /** Every mode is free for everyone — no Premium check, no drill limit. */
    freeTrial: boolean("free_trial").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("courses_inst_code_idx").on(t.institutionId, t.code)],
);

/** Which departments take a course by default (used to pre-tick courses during onboarding). */
export const courseDepartments = pgTable(
  "course_departments",
  {
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    departmentId: uuid("department_id").notNull().references(() => departments.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.departmentId] })],
);

export const topics = pgTable("topics", {
  id: id(),
  courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
});

/* ───────────────────────── Users ───────────────────────── */

export const users = pgTable("users", {
  /** Same id as the Supabase auth user. */
  id: uuid("id").primaryKey(),
  phone: text("phone"),
  email: text("email"),
  firstName: text("first_name"),
  surname: text("surname"),
  displayName: text("display_name"),
  /** A requested name change waiting for moderation. Boards keep showing displayName. */
  pendingDisplayName: text("pending_display_name"),
  nameChangedAt: timestamp("name_changed_at", { withTimezone: true }),
  role: roleEnum("role").notNull().default("student"),
  institutionId: uuid("institution_id").references(() => institutions.id),
  departmentId: uuid("department_id").references(() => departments.id),
  level: integer("level"),
  onboarded: boolean("onboarded").notNull().default(false),
  /** True once the account has a password. New accounts (and password resets) are sent to "Create a password". */
  passwordSet: boolean("password_set").notNull().default(false),
  hiddenFromBoards: boolean("hidden_from_boards").notNull().default(false),
  suspended: boolean("suspended").notNull().default(false),
  suspendReason: text("suspend_reason"),
  /** Short code used in friend invite links. */
  inviteCode: text("invite_code").unique(),
  notifyStreak: boolean("notify_streak").notNull().default(true),
  notifyPapers: boolean("notify_papers").notNull().default(true),
  /** 8 am push that today's daily pop quiz is ready. */
  notifyDaily: boolean("notify_daily").notNull().default(true),
  /** Null until setup. institutionId is the school, JAMB, or the exam body, by path. */
  path: pathEnum("path"),
  /** Professional level, e.g. "Foundation". */
  stage: text("stage"),
  dietId: uuid("diet_id").references(() => examDiets.id, { onDelete: "set null" }),
  /** JAMB: the day of their UTME, if they know it. */
  examDate: date("exam_date"),
  /** The centre or ambassador who brought them. Set once; only an admin changes it. */
  partnerId: uuid("partner_id").references((): AnyPgColumn => partners.id, { onDelete: "set null" }),
  partnerSource: text("partner_source").$type<"link" | "code" | "admin">(),
  partnerAt: timestamp("partner_at", { withTimezone: true }),
  /** Whether their centre may see their scores. Null = not asked yet. */
  shareScores: boolean("share_scores"),
  shareDecidedAt: timestamp("share_decided_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const userCourses = pgTable(
  "user_courses",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    /** Added after setup; counts towards MAX_ADDED_COURSES. */
    addedLater: boolean("added_later").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] })],
);

/** Courses a content admin may edit. Super admins can edit everything. */
export const adminCourses = pgTable(
  "admin_courses",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] })],
);

export const friendships = pgTable(
  "friendships",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    friendId: uuid("friend_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.friendId] })],
);

/* ───────────────────────── Content ───────────────────────── */

export const uploads = pgTable("uploads", {
  id: id(),
  courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
  /** Storage paths of the question-paper files, in page order. */
  files: jsonb("files").$type<{ path: string; mime: string; name: string }[]>().notNull(),
  answerKeyFile: jsonb("answer_key_file").$type<{ path: string; mime: string; name: string } | null>(),
  status: uploadStatusEnum("status").notNull().default("processing"),
  session: text("session").notNull(), // 2023/2024
  semester: integer("semester").notNull().default(1),
  examType: examTypeEnum("exam_type").notNull().default("exam"),
  timeLimitMin: integer("time_limit_min").notNull(),
  optionCount: integer("option_count").notNull().default(4),
  negativeMark: real("negative_mark").notNull().default(0),
  /** Pipeline progress shown on the processing screen. */
  progress: jsonb("progress").$type<{ step: number; total: number; label: string }>(),
  log: jsonb("log").$type<string[]>().notNull().default([]),
  error: text("error"),
  uploadedBy: uuid("uploaded_by").notNull().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const papers = pgTable("papers", {
  id: id(),
  courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
  uploadId: uuid("upload_id").references(() => uploads.id, { onDelete: "set null" }),
  session: text("session").notNull(),
  semester: integer("semester").notNull().default(1),
  examType: examTypeEnum("exam_type").notNull().default("exam"),
  timeLimitMin: integer("time_limit_min").notNull(),
  optionCount: integer("option_count").notNull().default(4),
  negativeMark: real("negative_mark").notNull().default(0),
  status: paperStatusEnum("status").notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  publishedBy: uuid("published_by").references(() => users.id),
  createdAt: createdAt(),
});

export const questions = pgTable(
  "questions",
  {
    id: id(),
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "set null" }),
    text: text("text").notNull(),
    options: jsonb("options").$type<string[]>().notNull(),
    /** 0-based index into options. Null when the source had no key and none was proposed. */
    correctOption: integer("correct_option"),
    /** False when the key came from the AI, not the source or a person. Unverified questions stay out of exam mode. */
    answerVerified: boolean("answer_verified").notNull().default(false),
    explanation: text("explanation"),
    /** One line on why the most common wrong answer is a trap. */
    trap: text("trap"),
    workedSteps: jsonb("worked_steps").$type<string[]>(),
    imagePath: text("image_path"),
    imageAlt: text("image_alt"),
    imageBytes: integer("image_bytes"),
    difficulty: difficultyEnum("difficulty").notNull().default("medium"),
    status: questionStatusEnum("status").notNull().default("draft"),
    /** Auto-hidden after 3 open reports. */
    autoHidden: boolean("auto_hidden").notNull().default(false),
    confidence: real("confidence"),
    /** Pipeline flags shown at the top of the review list, e.g. "Option D smudged". */
    flags: jsonb("flags").$type<string[]>().notNull().default([]),
    hasDiagram: boolean("has_diagram").notNull().default(false),
    sourceUploadId: uuid("source_upload_id").references(() => uploads.id, { onDelete: "set null" }),
    sourcePage: integer("source_page"),
    sourceBox: jsonb("source_box").$type<{ x: number; y: number; w: number; h: number } | null>(),
    sourceNumber: integer("source_number"),
    /** Links repeats across years. */
    repeatOfId: uuid("repeat_of_id"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("questions_course_idx").on(t.courseId), index("questions_topic_idx").on(t.topicId)],
);

export const paperQuestions = pgTable(
  "paper_questions",
  {
    paperId: uuid("paper_id").notNull().references(() => papers.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.paperId, t.questionId] })],
);

/**
 * A quiz an admin sets for a course. The admin picks the course, topics, size and time;
 * the questions are drawn at random across those topics and every student sits the same set.
 */
export const quizzes = pgTable(
  "quizzes",
  {
    id: id(),
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    instructions: text("instructions"),
    /** Topics the draw came from. Empty = every topic in the course. */
    topicIds: jsonb("topic_ids").$type<string[]>().notNull().default([]),
    /** The drawn questions, in the order they were drawn (each student sees them shuffled). */
    questionIds: jsonb("question_ids").$type<string[]>().notNull(),
    timeLimitMin: integer("time_limit_min").notNull(),
    negativeMark: real("negative_mark").notNull().default(0),
    status: quizStatusEnum("status").notNull().default("draft"),
    /** Optional last day to sit it; after this it closes itself. */
    closesAt: timestamp("closes_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdBy: uuid("created_by").notNull().references(() => users.id),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("quizzes_course_idx").on(t.courseId, t.status)],
);

/* ───────────────────────── Attempts ───────────────────────── */

export const attempts = pgTable(
  "attempts",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    mode: modeEnum("mode").notNull(),
    courseId: uuid("course_id").notNull().references(() => courses.id),
    paperId: uuid("paper_id").references(() => papers.id),
    topicId: uuid("topic_id").references(() => topics.id),
    challengeId: uuid("challenge_id"),
    quizId: uuid("quiz_id").references(() => quizzes.id, { onDelete: "set null" }),
    dailyDate: date("daily_date"),
    /** Question ids in the order this student sees them. */
    questionIds: jsonb("question_ids").$type<string[]>().notNull(),
    /** Per question, the original option indexes in display order. */
    optionOrders: jsonb("option_orders").$type<number[][]>().notNull(),
    negativeMark: real("negative_mark").notNull().default(0),
    timeLimitSec: integer("time_limit_sec"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    deadlineAt: timestamp("deadline_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    autoSubmitted: boolean("auto_submitted").notNull().default(false),
    score: real("score"),
    maxScore: integer("max_score"),
    correctCount: integer("correct_count"),
    wrongCount: integer("wrong_count"),
    skippedCount: integer("skipped_count"),
    timeTakenSec: integer("time_taken_sec"),
    xpEarned: integer("xp_earned"),
    /** Taken offline and synced later: earns XP but never counts toward course score. */
    offline: boolean("offline").notNull().default(false),
    countsForBoard: boolean("counts_for_board").notNull().default(false),
    /** Fair-play hold. */
    flagged: boolean("flagged").notNull().default(false),
    flagReason: text("flag_reason"),
    reviewStatus: reviewStatusEnum("review_status").notNull().default("none"),
    /** Client-generated id for offline attempts so sync is idempotent. */
    clientId: text("client_id").unique(),
  },
  (t) => [index("attempts_user_idx").on(t.userId), index("attempts_course_idx").on(t.courseId)],
);

export const attemptAnswers = pgTable(
  "attempt_answers",
  {
    attemptId: uuid("attempt_id").notNull().references(() => attempts.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
    /** Original (unshuffled) option index, or null if skipped. */
    chosenOption: integer("chosen_option"),
    correct: boolean("correct"),
    timeSpentMs: integer("time_spent_ms").notNull().default(0),
    flagged: boolean("flagged").notNull().default(false),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.attemptId, t.questionId] }), index("answers_question_idx").on(t.questionId)],
);

/* ───────────────────────── Derived / gamification ───────────────────────── */

export const xpEvents = pgTable(
  "xp_events",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    attemptId: uuid("attempt_id").references(() => attempts.id, { onDelete: "set null" }),
    amount: integer("amount").notNull(),
    reason: text("reason").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("xp_user_time_idx").on(t.userId, t.createdAt)],
);

export const userCourseStats = pgTable(
  "user_course_stats",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    /** 0–100. Weighted average of best 5 ranked attempts. */
    courseScore: real("course_score").notNull().default(0),
    rankedAttempts: integer("ranked_attempts").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId] }), index("ucs_board_idx").on(t.courseId, t.courseScore)],
);

export const userStreaks = pgTable("user_streaks", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  current: integer("current").notNull().default(0),
  best: integer("best").notNull().default(0),
  /** Lagos-local date of the last session that counted. */
  lastActiveDate: date("last_active_date"),
  freezes: integer("freezes").notNull().default(0),
  freezeUsedOn: date("freeze_used_on"),
  /** Length of the streak the daily job just ended, and when. Shown once on Home. */
  brokenStreak: integer("broken_streak"),
  brokenOn: date("broken_on"),
  /** Streak length the last freeze saved. */
  frozenStreak: integer("frozen_streak"),
  totalXp: integer("total_xp").notNull().default(0),
  questionsAnswered: integer("questions_answered").notNull().default(0),
  questionsCorrect: integer("questions_correct").notNull().default(0),
});

export const badgesEarned = pgTable(
  "badges_earned",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    badgeKey: text("badge_key").notNull(),
    earnedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.badgeKey] })],
);

export const questionReports = pgTable("question_reports", {
  id: id(),
  questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  reason: reportReasonEnum("reason").notNull(),
  note: text("note"),
  status: reportStatusEnum("status").notNull().default("open"),
  createdAt: createdAt(),
});

export const bookmarks = pgTable(
  "bookmarks",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.questionId] })],
);

export const dailyChallenges = pgTable(
  "daily_challenges",
  {
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    questionIds: jsonb("question_ids").$type<string[]>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.courseId, t.date] })],
);

export const challenges = pgTable("challenges", {
  id: id(),
  code: text("code").notNull().unique(),
  creatorId: uuid("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  paperId: uuid("paper_id").notNull().references(() => papers.id, { onDelete: "cascade" }),
  creatorAttemptId: uuid("creator_attempt_id").references(() => attempts.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const askMessages = pgTable(
  "ask_messages",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    questionId: uuid("question_id").notNull().references(() => questions.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("ask_user_time_idx").on(t.userId, t.createdAt)],
);

/** An admin invite waiting for that phone/email to sign in for the first time. */
export const adminInvites = pgTable("admin_invites", {
  id: id(),
  contact: text("contact").notNull().unique(), // +2348000000000 or email
  role: roleEnum("role").notNull(),
  courseIds: jsonb("course_ids").$type<string[]>().notNull().default([]),
  /** Professional levels the invite was scoped by ("ICAN Foundation"); courseIds already holds their papers. */
  stages: jsonb("stages").$type<string[]>().notNull().default([]),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const institutionRequests = pgTable("institution_requests", {
  id: id(),
  name: text("name").notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/** A09: students waiting for a "coming soon" school to open. */
export const waitlist = pgTable(
  "waitlist",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    institutionId: uuid("institution_id").notNull().references(() => institutions.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.institutionId] })],
);

/* ───────────────────────── Notifications ───────────────────────── */

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: createdAt(),
});

/** In-app inbox; every push is also stored here. */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"streak" | "paper" | "score_corrected" | "challenge" | "rank" | "name" | "daily" | "premium">().notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    url: text("url"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/** Each student's course rank at the start of the week, for "↑ 12 this week". */
export const rankSnapshots = pgTable(
  "rank_snapshots",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    weekStart: date("week_start").notNull(),
    rank: integer("rank").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.courseId, t.weekStart] })],
);

/* ───────────────────────── Premium ───────────────────────── */

/** One row (id 1). Until limitsOn is true, every student has every feature. */
export const premiumSettings = pgTable("premium_settings", {
  id: integer("id").primaryKey().default(1),
  limitsOn: boolean("limits_on").notNull().default(false),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A semester students can pay for. Access runs to the end of endsOn, Lagos time, whenever they pay. */
export const premiumPlans = pgTable("premium_plans", {
  id: id(),
  name: text("name").notNull(), // 2026/2027 first semester
  priceNaira: integer("price_naira").notNull(),
  /** First day of the semester. Shown to students; paying earlier is fine. Null on older plans. */
  startsOn: date("starts_on"),
  endsOn: date("ends_on").notNull(),
  onSale: boolean("on_sale").notNull().default(false),
  /** Who it's sold to. One plan is on sale per path, and per exam body on the professional path. */
  path: pathEnum("path").notNull().default("university"),
  /** The university, exam body or JAMB the plan is for. Null = every student on the path without one of their own. */
  institutionId: uuid("institution_id").references(() => institutions.id, { onDelete: "cascade" }),
  /** Shown on the card: "First semester 2026/2027", "UTME 2027", "ICAN, May 2027 diet". */
  label: text("label"),
  description: text("description"),
  createdAt: createdAt(),
});

/** A checkout. The row is written before the student leaves for Paystack, so a payment can always be traced. */
export const payments = pgTable(
  "payments",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").notNull().references(() => premiumPlans.id),
    /** Ours, sent to Paystack and echoed back by it. */
    reference: text("reference").notNull().unique(),
    /** The price when checkout opened; a later price change doesn't affect it. */
    amountNaira: integer("amount_naira").notNull(),
    status: paymentStatusEnum("status").notNull().default("pending"),
    channel: text("channel"),
    note: text("note"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** The plan's price before any discount. amountNaira is what was charged. */
    fullPriceNaira: integer("full_price_naira"),
    discountId: uuid("discount_id").references(() => discounts.id, { onDelete: "set null" }),
    discountNaira: integer("discount_naira").notNull().default(0),
    /** The partner paid through the Paystack split on this payment, and how much they get. */
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "set null" }),
    commissionNaira: integer("commission_naira").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("payments_user_idx").on(t.userId), index("payments_partner_idx").on(t.partnerId)],
);

/** Who has Premium, until when, and why. A student has Premium while any unrevoked grant is in date. */
export const premiumGrants = pgTable(
  "premium_grants",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").references(() => premiumPlans.id),
    source: grantSourceEnum("source").notNull(),
    /** Unique, so one payment can never give Premium twice. */
    paymentId: uuid("payment_id").unique().references(() => payments.id),
    until: timestamp("until", { withTimezone: true }).notNull(),
    note: text("note"),
    grantedBy: uuid("granted_by").references(() => users.id, { onDelete: "set null" }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("grants_user_idx").on(t.userId, t.until)],
);

/* ───────────────────────── Flashcards ───────────────────────── */

/** One course material (lecture note, handout) and the cards made from it. */
export const cardDecks = pgTable(
  "card_decks",
  {
    id: id(),
    courseId: uuid("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** Empty when the admin writes the cards by hand. */
    files: jsonb("files").$type<{ path: string; mime: string; name: string }[]>().notNull().default([]),
    status: uploadStatusEnum("status").notNull().default("processing"),
    progress: jsonb("progress").$type<{ step: number; total: number; label: string }>(),
    log: jsonb("log").$type<string[]>().notNull().default([]),
    error: text("error"),
    /** First time it went live; students are told once. */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Who uploaded the notes. Partner notes wait in the admin review queue. */
    source: noteSourceEnum("source").notNull().default("admin"),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "set null" }),
    /** Where a note is in review. Null on decks admins make and publish themselves. */
    reviewStatus: noteReviewEnum("review_status"),
    adminComment: text("admin_comment"),
    dupesRemoved: integer("dupes_removed").notNull().default(0),
    /** The uploader confirmed they may share the material. */
    rightsConfirmed: boolean("rights_confirmed").notNull().default(false),
    createdBy: uuid("created_by").notNull().references(() => users.id),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("decks_course_idx").on(t.courseId, t.status)],
);

export const cards = pgTable(
  "cards",
  {
    id: id(),
    deckId: uuid("deck_id").notNull().references(() => cardDecks.id, { onDelete: "cascade" }),
    kind: cardKindEnum("kind").notNull().default("basic"),
    /** The question, or for a cloze card the sentence with the hidden part in [[double brackets]]. */
    front: text("front").notNull(),
    /** The answer. On a cloze card, an optional extra line shown with it. */
    back: text("back").notNull().default(""),
    /** The core concept the card tests. */
    concept: text("concept"),
    sourcePage: integer("source_page"),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("cards_deck_idx").on(t.deckId, t.position)],
);

/** Where one student is with one card. No row = not seen yet. Rules: src/shared/cards.ts. */
export const cardProgress = pgTable(
  "card_progress",
  {
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    cardId: uuid("card_id").notNull().references(() => cards.id, { onDelete: "cascade" }),
    ease: real("ease").notNull(),
    /** 0 while the card is still being learned in today's session. */
    intervalDays: integer("interval_days").notNull(),
    reviews: integer("reviews").notNull(),
    lapses: integer("lapses").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    lastGrade: text("last_grade").$type<"again" | "hard" | "good" | "easy">().notNull(),
    /** Lagos date first seen; counts towards the day's new cards. */
    startedOn: date("started_on").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.cardId] }), index("card_progress_due_idx").on(t.userId, t.dueAt)],
);


/* ───────────────────────── Partners ───────────────────────── */

/**
 * A tutorial centre or an ambassador. Students who join through their link (/r/CODE) are theirs, and they
 * earn commissionNaira on each Premium payment those students make, through a Paystack split.
 */
export const partners = pgTable("partners", {
  id: id(),
  kind: partnerKindEnum("kind").notNull(),
  name: text("name").notNull(),
  /** Upper case, A–Z 0–9 and "-". */
  code: text("code").notNull().unique(),
  logoUrl: text("logo_url"),
  area: text("area"),
  phone: text("phone"),
  social: text("social"),
  /** Centre: the levels it teaches, e.g. ["ICAN Foundation", "ICAN Skills"]. */
  stages: jsonb("stages").$type<string[]>().notNull().default([]),
  /** Ambassador: their school. Centre: the main exam body it teaches. */
  institutionId: uuid("institution_id").references(() => institutions.id, { onDelete: "set null" }),
  contactName: text("contact_name"),
  contactEmail: text("contact_email"),
  commissionNaira: integer("commission_naira").notNull().default(500),
  status: partnerStatusEnum("status").notNull().default("invited"),
  pausedReason: text("paused_reason"),
  /** Paystack subaccount code (ACCT_…). Without it no split is sent. */
  paystackSubaccount: text("paystack_subaccount"),
  bankName: text("bank_name"),
  bankCode: text("bank_code"),
  accountLast4: text("account_last4"),
  accountName: text("account_name"),
  agreedAt: timestamp("agreed_at", { withTimezone: true }),
  /** Times the /r/CODE page was opened, for "How it is doing". */
  linkOpens: integer("link_opens").notNull().default(0),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/** Who runs a partner. A student can also be an ambassador. */
export const partnerMembers = pgTable(
  "partner_members",
  {
    id: id(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: partnerRoleEnum("role").notNull(),
    /** Tutor: the levels they look after. Empty = all of the centre's. */
    stages: jsonb("stages").$type<string[]>().notNull().default([]),
    /** Last time they opened the dashboard (updated at most every few minutes). */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("partner_members_uniq").on(t.partnerId, t.userId), index("partner_members_user_idx").on(t.userId)],
);

/** A setup link (/invite/TOKEN) for an owner or a tutor. Good for 14 days, once. */
export const partnerInvites = pgTable("partner_invites", {
  id: id(),
  token: text("token").notNull().unique(),
  partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  email: text("email"),
  role: partnerRoleEnum("role").notNull(),
  stages: jsonb("stages").$type<string[]>().notNull().default([]),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/** Once a partner is live, a new bank account waits for an admin, so a stolen login can't redirect payouts. */
export const partnerBankChanges = pgTable("partner_bank_changes", {
  id: id(),
  partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
  bankName: text("bank_name").notNull(),
  bankCode: text("bank_code").notNull(),
  accountNumber: text("account_number").notNull(),
  accountName: text("account_name").notNull(),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  status: bankChangeStatusEnum("status").notNull().default("pending"),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: createdAt(),
});

/** What a partner earned on one payment. Paystack's split already paid it; this is the record. */
export const commissions = pgTable(
  "commissions",
  {
    id: id(),
    partnerId: uuid("partner_id").notNull().references(() => partners.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id").notNull().unique().references(() => payments.id, { onDelete: "cascade" }),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    amountNaira: integer("amount_naira").notNull(),
    status: commissionStatusEnum("status").notNull().default("paid"),
    createdAt: createdAt(),
  },
  (t) => [index("commissions_partner_idx").on(t.partnerId, t.createdAt)],
);

/** An admin's offer, shared as /d/CODE. Partners never give discounts, and a discount never cuts their share. */
export const discounts = pgTable("discounts", {
  id: id(),
  code: text("code").notNull().unique(),
  label: text("label").notNull(),
  percentOff: integer("percent_off"),
  nairaOff: integer("naira_off"),
  /** Null = every path. */
  path: pathEnum("path"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull().defaultNow(),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  maxUses: integer("max_uses"),
  firstPaymentOnly: boolean("first_payment_only").notNull().default(true),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/* ───────────────────────── Site ───────────────────────── */

export const bookingKindEnum = pgEnum("booking_kind", ["demo", "centre", "school", "student"]);
export const bookingStatusEnum = pgEnum("booking_status", ["new", "contacted", "done"]);

/** "Book a session" on the marketing site. Someone at IntelQA calls them back. */
export const sessionBookings = pgTable(
  "session_bookings",
  {
    id: id(),
    kind: bookingKindEnum("kind").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    organisation: text("organisation"),
    role: text("role"),
    interest: text("interest"),
    preferredDate: date("preferred_date"),
    preferredTime: text("preferred_time"),
    message: text("message"),
    status: bookingStatusEnum("status").notNull().default("new"),
    createdAt: createdAt(),
  },
  (t) => [index("bookings_status_idx").on(t.status, t.createdAt)],
);
