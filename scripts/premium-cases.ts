/**
 * Checks Premium end to end against a local database: free limits, Paystack checkout (faked), the webhook,
 * double deliveries, wrong amounts, and the flashcard scheduler.
 *
 *   npm run db:local, then migrate and seed with --demo, then:
 *   DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5433/postgres DATABASE_LOCAL=1 npx tsx scripts/premium-cases.ts
 */
import { createHmac } from "node:crypto";
import { schedule } from "../src/shared/cards";

if (!/@(127\.0\.0\.1|localhost):/.test(process.env.DATABASE_URL ?? "")) {
  console.error("This writes test payments. Point DATABASE_URL at a local database.");
  process.exit(1);
}
const KEY = "sk_test_fake";
Object.assign(process.env, { DEV_AUTH: "1", PAYSTACK_SECRET_KEY: KEY, APP_URL: "http://localhost:3000" });

const STUDENT = "00000000-0000-4000-8000-000000000001";
const CONTENT = "00000000-0000-4000-8000-000000000002";
const SUPER = "00000000-0000-4000-8000-000000000003";

let failures = 0;
function check(name: string, ok: boolean, detail: unknown = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail !== "" ? `  · ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
  if (!ok) failures++;
}

/** What the fake Paystack says about each payment. */
const paystack = new Map<string, { status: string; amount: number; currency: string }>();
let initialised: { email: string; amount: number; reference: string; callback_url: string } | null = null;
globalThis.fetch = (async (url: string, init?: RequestInit) => {
  if (String(url).endsWith("/transaction/initialize")) {
    initialised = JSON.parse(String(init?.body));
    return Response.json({ status: true, data: { authorization_url: "https://checkout.paystack.com/test" } });
  }
  const ref = decodeURIComponent(String(url).split("/verify/")[1] ?? "");
  const tx = paystack.get(ref);
  return tx ? Response.json({ status: true, data: tx }) : Response.json({ status: false, message: "not found" }, { status: 404 });
}) as typeof fetch;

async function main() {
  const { app } = await import("../src/server");
  const { db, schema } = await import("../src/server/db/client");
  const { eq } = await import("drizzle-orm");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const call = async (user: string, method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> => {
    const r = await app.request(`/api${path}`, { method, headers: { "x-dev-user": user, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  const hook = (body: unknown, signature?: string) => {
    const raw = JSON.stringify(body);
    return app.request("/api/webhooks/paystack", { method: "POST", body: raw, headers: { "x-paystack-signature": signature ?? createHmac("sha512", KEY).update(raw).digest("hex") } });
  };

  // Start clean, so the script can run twice.
  await db.delete(schema.premiumGrants);
  await db.delete(schema.payments);
  await db.delete(schema.premiumPlans);
  await db.delete(schema.premiumSettings);
  await db.delete(schema.attempts).where(eq(schema.attempts.userId, STUDENT));

  const home = (await call(STUDENT, "GET", "/me/home")).json;
  const course = home.courses.find((c: { code: string }) => c.code === "GST 111");
  const page = (await call(STUDENT, "GET", `/catalog/courses/${course.id}`)).json;

  // Before launch
  check("everything is open before launch", (await call(STUDENT, "POST", "/attempts", { mode: "exam", paperId: page.papers[0].id })).status === 201);
  check("limits need a semester on sale", (await call(SUPER, "PATCH", "/admin/premium", { limitsOn: true })).status === 422);
  check("content admins can't open Premium settings", (await call(CONTENT, "GET", "/admin/premium")).status === 403);
  const plan = (await call(SUPER, "POST", "/admin/premium/plans", { name: "Test semester", priceNaira: 3500, endsOn: "2099-03-31" })).json.id;
  await call(SUPER, "PATCH", `/admin/premium/plans/${plan}`, { onSale: true });
  check("students can't pay before launch", (await call(STUDENT, "POST", "/premium/checkout", { planId: plan })).status === 409);
  check("switch the limits on", (await call(SUPER, "PATCH", "/admin/premium", { limitsOn: true })).status === 200);
  check("can't take the only semester off sale while limits are on", (await call(SUPER, "PATCH", `/admin/premium/plans/${plan}`, { onSale: false })).status === 409);

  // Two quizzes, so one is free and one isn't
  const quizIds: string[] = [];
  for (const title of ["Premium case A", "Premium case B"]) {
    const q = await call(CONTENT, "POST", "/admin/quizzes", { courseId: course.id, title, questionCount: 5, timeLimitMin: 10, topicIds: [] });
    await call(CONTENT, "PATCH", `/admin/quizzes/${q.json.id}`, { status: "live" });
    quizIds.push(q.json.id);
  }

  // Free
  const start = (body: unknown) => call(STUDENT, "POST", "/attempts", body);
  check("free: no exam simulation", (await start({ mode: "exam", paperId: page.papers[0].id })).status === 402);
  check("free: no topic practice", (await start({ mode: "topic", topicId: page.topics[0].id })).status === 402);
  check("free: no retry", (await start({ mode: "retry", courseId: course.id })).status === 402);
  check("free: no offline download", (await call(STUDENT, "GET", `/papers/${page.papers[0].id}/offline`)).status === 402 && (await call(STUDENT, "GET", `/papers/course/${course.id}/offline`)).status === 402);
  const drills = [];
  for (let i = 0; i < 4; i++) drills.push(await start({ mode: "drill", courseId: course.id, size: 10 }));
  check("free: three drills a day", drills.map((d) => d.status).join() === "201,201,201,402", drills.map((d) => d.status).join());
  const listed = (await call(STUDENT, "GET", `/quizzes?course=${course.id}`)).json.quizzes as { id: string; locked: boolean; title: string }[];
  const open = listed.filter((q) => !q.locked);
  check("free: exactly one quiz open in the course", open.length === 1 && listed.length >= 2, `${open.length} of ${listed.length}`);
  check("free: a locked quiz won't start", (await start({ mode: "quiz", quizId: listed.find((q) => q.locked)!.id })).status === 402);
  const sit = await start({ mode: "quiz", quizId: open[0].id });
  await call(STUDENT, "POST", `/attempts/${sit.json.id}/submit`);
  const openReview = (await call(STUDENT, "GET", `/attempts/${sit.json.id}/review?filter=all`)).json;
  check("free: the free quiz keeps its explanations", openReview.locked === false && openReview.items.some((i: { question: { explanation: string } }) => i.question.explanation));
  await call(STUDENT, "POST", `/attempts/${drills[0].json.id}/submit`);
  const shut = (await call(STUDENT, "GET", `/attempts/${drills[0].json.id}/review?filter=all`)).json;
  check("free: a drill shows answers but no explanations", shut.locked === true && shut.items.every((i: { question: { explanation: null; trap: null; workedSteps: null; correctOption: number } }) => i.question.explanation === null && i.question.trap === null && i.question.workedSteps === null && i.question.correctOption != null));
  check("free: daily quiz still opens", (await start({ mode: "daily", courseId: course.id })).status === 201);
  check("free: one Ask to try", (await call(STUDENT, "GET", "/me")).json.ask.limit === 1);
  check("free: flashcards are locked", (await call(STUDENT, "GET", `/cards/session?course=${course.id}`)).status === 402);

  // Paying
  const out = await call(STUDENT, "POST", "/premium/checkout", { planId: plan, email: "student@example.com" });
  check("checkout opens for ₦3,500", out.status === 201 && initialised?.amount === 350000 && initialised.callback_url === "http://localhost:3000/me/premium", initialised?.amount);
  const ref = out.json.reference as string;
  const paid = { event: "charge.success", data: { reference: ref } };
  check("webhook with a bad signature is refused", (await hook(paid, "00")).status === 401);
  paystack.set(ref, { status: "success", amount: 100, currency: "NGN" });
  await hook(paid);
  check("underpaying gives nothing", (await call(STUDENT, "GET", "/premium")).json.full === false);
  paystack.set(ref, { status: "abandoned", amount: 350000, currency: "NGN" });
  check("an abandoned payment gives nothing", (await call(STUDENT, "POST", "/premium/confirm", { reference: ref })).json.status === "failed");
  check("someone else can't confirm it", (await call(CONTENT, "POST", "/premium/confirm", { reference: ref })).status === 404);
  paystack.set(ref, { status: "success", amount: 350000, currency: "NGN" });
  const both = await Promise.all([hook(paid), call(STUDENT, "POST", "/premium/confirm", { reference: ref }), hook(paid)]);
  const grants = await db.select().from(schema.premiumGrants);
  check("paid once, told three times, one grant", both.every((r) => r.status === 200) && grants.length === 1 && grants[0].until.toISOString() === "2099-03-31T22:59:59.000Z", `${grants.length} grant(s)`);
  check("a payment we don't know is ignored", (await hook({ event: "charge.success", data: { reference: "other-app" } })).status === 200);
  check("can't buy the same semester twice", (await call(STUDENT, "POST", "/premium/checkout", { planId: plan })).status === 409);

  // Premium
  check("premium: exam, drill and retry open", (await start({ mode: "exam", paperId: page.papers[0].id })).status === 201 && (await start({ mode: "drill", courseId: course.id, size: 10 })).status === 201);
  check("premium: old drill explanations open up", (await call(STUDENT, "GET", `/attempts/${drills[0].json.id}/review?filter=all`)).json.locked === false);
  check("premium: no quiz is locked", (await call(STUDENT, "GET", `/quizzes?course=${course.id}`)).json.quizzes.every((q: { locked: boolean }) => !q.locked));
  check("last day can't move earlier once sold", (await call(SUPER, "PATCH", `/admin/premium/plans/${plan}`, { endsOn: "2099-01-01" })).status === 409);
  const grantId = (await call(SUPER, "GET", "/admin/premium")).json.grants[0].id;
  await call(SUPER, "DELETE", `/admin/premium/grants/${grantId}`);
  check("ending Premium locks it again", (await call(STUDENT, "GET", "/premium")).json.full === false);
  await hook(paid);
  check("a late webhook doesn't undo that", (await call(STUDENT, "GET", "/premium")).json.full === false);

  // Scheduler
  const now = new Date("2026-12-16T20:00:00Z"); // 9 pm in Lagos
  const first = schedule(null, "good", now);
  check("Good on a new card: tomorrow, from midnight in Lagos", first.intervalDays === 1 && first.dueAt.toISOString() === "2026-12-16T23:00:00.000Z", first.dueAt.toISOString());
  check("late at night still counts as the next day", schedule(null, "good", new Date("2026-12-16T23:30:00Z")).dueAt.toISOString() === "2026-12-17T23:00:00.000Z");
  const gaps = [first.intervalDays];
  let s = first;
  for (let i = 0; i < 6; i++) gaps.push((s = schedule(s, "good", now)).intervalDays);
  check("gaps grow, then stop at 60 days", gaps.every((g, i) => i === 0 || g >= gaps[i - 1]) && gaps.at(-1) === 60, gaps.join(" → "));
  const old = { ease: 2.5, intervalDays: 10, reviews: 5, lapses: 0 };
  const [again, hard, good, easy] = (["again", "hard", "good", "easy"] as const).map((g) => schedule(old, g, now));
  check("Forgot resets, and Hard < Good < Easy", again.intervalDays === 0 && again.lapses === 1 && hard.intervalDays < good.intervalDays && good.intervalDays < easy.intervalDays, [again, hard, good, easy].map((x) => x.intervalDays).join(", "));

  // Leave the database as a fresh install has it: limits off.
  for (const id of quizIds) await db.delete(schema.quizzes).where(eq(schema.quizzes.id, id));
  await call(SUPER, "PATCH", "/admin/premium", { limitsOn: false });
  console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
  process.exit(failures ? 1 : 0);
}
void main();
