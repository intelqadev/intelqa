import { Hono, type Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { env } from "./env";
import { auth } from "./middleware/auth";
import { requireAdmin, requireSuper } from "./middleware/admin";
import { catalogRoutes } from "./routes/catalog";
import { paperRoutes } from "./routes/papers";
import { attemptRoutes } from "./routes/attempts";
import { leaderboardRoutes } from "./routes/leaderboard";
import { meRoutes } from "./routes/me";
import { questionRoutes } from "./routes/questions";
import { challengeRoutes, publicChallengeRoutes } from "./routes/challenges";
import { quizRoutes } from "./routes/quizzes";
import { authRoutes } from "./routes/auth";
import { adminQuizRoutes } from "./routes/admin/quizzes";
import { adminUploadRoutes } from "./routes/admin/uploads";
import { adminPaperRoutes } from "./routes/admin/papers";
import { adminQuestionRoutes } from "./routes/admin/questions";
import { adminInsightRoutes } from "./routes/admin/insights";
import { superRoutes } from "./routes/admin/super";
import { runDaily, runEvening, runMorning } from "./jobs/daily";
import { paystackWebhook, premiumRoutes } from "./routes/premium";
import { cardRoutes } from "./routes/cards";
import { adminCardRoutes } from "./routes/admin/cards";
import { adminPremiumRoutes } from "./routes/admin/premium";
import { fileRoutes } from "./routes/files";
import { publicRoutes } from "./routes/public";
import { partnerRoutes } from "./routes/partner";
import { adminStudentRoutes } from "./routes/admin/students";
import { adminCommissionRoutes, adminPartnerRoutes } from "./routes/admin/partners";
import { adminDiscountRoutes } from "./routes/admin/discounts";
import { adminReviewRoutes } from "./routes/admin/review";
import { adminCatalogueRoutes } from "./routes/admin/catalogue";
import { adminBookingRoutes } from "./routes/admin/bookings";
import type { AppEnv } from "./types";

/**
 * The whole API. Routes stay thin (validate, call a service, return JSON);
 * the logic lives in services/. Mounted by Next.js at /api.
 */
export const app = new Hono<AppEnv>().basePath("/api");

if (env.NODE_ENV !== "production") app.use(logger());

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error("[api]", c.req.method, c.req.path, err);
  return c.json({ error: "Something went wrong on our side. Try again." }, 500);
});
app.notFound((c) => c.json({ error: "Not found" }, 404));

/* Public */
app.get("/health", (c) => c.json({ ok: true, time: new Date() }));
app.route("/public/challenges", publicChallengeRoutes);
// Link pages (/r, /d, /invite, /join) and the site's booking form, before anyone signs in.
app.route("/public", publicRoutes);
app.route("/auth", authRoutes);
// Local storage driver only: question images are public, upload scans need a signed link.
app.route("/files", fileRoutes);
// Checked by Paystack's signature, not a sign-in.
app.route("/webhooks/paystack", paystackWebhook);

/** Daily cron: called by pg_cron, a GitHub Action, or Vercel Cron with the shared secret. */
const daily = async (c: Context<AppEnv>) => {
  const secret = c.req.header("authorization")?.replace(/^Bearer /, "");
  if (!env.CRON_SECRET || secret !== env.CRON_SECRET) return c.json({ error: "Forbidden" }, 403);
  return c.json(await runDaily());
};
app.post("/jobs/daily", daily);
app.get("/jobs/daily", daily);

/** Morning cron (8 am Lagos): the daily pop quiz push. GET too, since Vercel Cron calls with GET. */
const morning = async (c: Context<AppEnv>) => {
  const secret = c.req.header("authorization")?.replace(/^Bearer /, "");
  if (!env.CRON_SECRET || secret !== env.CRON_SECRET) return c.json({ error: "Forbidden" }, 403);
  return c.json(await runMorning());
};
app.post("/jobs/morning", morning);
app.get("/jobs/morning", morning);

/** Evening cron (8 pm Lagos): streak reminders. Same secret as the daily job. */
const evening = async (c: Context<AppEnv>) => {
  const secret = c.req.header("authorization")?.replace(/^Bearer /, "");
  if (!env.CRON_SECRET || secret !== env.CRON_SECRET) return c.json({ error: "Forbidden" }, 403);
  return c.json(await runEvening());
};
app.post("/jobs/evening", evening);
app.get("/jobs/evening", evening);

/* Signed in */
app.use("/catalog/*", auth);
app.use("/papers/*", auth);
app.use("/papers", auth);
app.use("/attempts/*", auth);
app.use("/attempts", auth);
app.use("/leaderboard", auth);
app.use("/me/*", auth);
app.use("/me", auth);
app.use("/questions/*", auth);
app.use("/challenges/*", auth);
app.use("/challenges", auth);
app.use("/quizzes/*", auth);
app.use("/quizzes", auth);
app.use("/cards/*", auth);
app.use("/cards", auth);
app.use("/premium/*", auth);
app.use("/premium", auth);
// Partner dashboards: signed in here, membership checked per route (accept needs none).
app.use("/partner/*", auth);
app.use("/admin/*", auth, requireAdmin);

app.route("/catalog", catalogRoutes);
app.route("/papers", paperRoutes);
app.route("/attempts", attemptRoutes);
app.route("/leaderboard", leaderboardRoutes);
app.route("/me", meRoutes);
app.route("/questions", questionRoutes);
app.route("/challenges", challengeRoutes);
app.route("/quizzes", quizRoutes);
app.route("/cards", cardRoutes);
app.route("/premium", premiumRoutes);
app.route("/partner", partnerRoutes);

/* Admin */
app.route("/admin/uploads", adminUploadRoutes);
app.route("/admin/papers", adminPaperRoutes);
app.route("/admin/questions", adminQuestionRoutes);
app.route("/admin/quizzes", adminQuizRoutes);
app.route("/admin/cards", adminCardRoutes);
app.route("/admin", adminInsightRoutes);
app.route("/admin", adminReviewRoutes);

/* Super admin */
for (const p of ["/admin/catalogue", "/admin/institutions/*", "/admin/institutions", "/admin/faculties", "/admin/departments", "/admin/courses/*", "/admin/courses", "/admin/topics/*", "/admin/admins/*", "/admin/admins", "/admin/invites/*", "/admin/moderation/*", "/admin/students/*", "/admin/students", "/admin/premium/*", "/admin/premium",
  "/admin/catalogue/*", "/admin/partners", "/admin/partners/*", "/admin/commissions/*", "/admin/discounts", "/admin/discounts/*", "/admin/bookings", "/admin/bookings/*"]) {
  app.use(p, requireSuper);
}
app.route("/admin/premium", adminPremiumRoutes);
app.route("/admin/students", adminStudentRoutes);
app.route("/admin/partners", adminPartnerRoutes);
app.route("/admin/commissions", adminCommissionRoutes);
app.route("/admin/discounts", adminDiscountRoutes);
app.route("/admin/catalogue", adminCatalogueRoutes);
app.route("/admin/bookings", adminBookingRoutes);
app.route("/admin", superRoutes);

export type AppType = typeof app;
