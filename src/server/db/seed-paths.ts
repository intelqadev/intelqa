/**
 * Seed data for the JAMB and professional paths, Premium plans per path, and (with --demo) a partner
 * centre, an ambassador and a discount with a few attributed students, so the dashboards have data.
 * Called from seed.ts after the university catalogue.
 */
import { eq, sql } from "drizzle-orm";
import type { DB } from "./client";
import * as s from "./schema";

export const JAMB_SUBJECTS: [code: string, title: string, compulsory?: boolean][] = [
  ["ENG", "Use of English", true],
  ["MTH", "Mathematics"],
  ["PHY", "Physics"],
  ["CHM", "Chemistry"],
  ["BIO", "Biology"],
  ["ECO", "Economics"],
  ["GOV", "Government"],
  ["LIT", "Literature in English"],
  ["CRS", "Christian Religious Studies"],
  ["COM", "Commerce"],
  ["GEO", "Geography"],
  ["ACC", "Principles of Accounts"],
];

/** ICAN's syllabus, by level. level orders the levels in lists. */
export const ICAN: [stage: string, level: number, papers: [code: string, title: string][]][] = [
  ["Foundation", 100, [["BMF", "Business, Management and Finance"], ["FA", "Financial Accounting"], ["MI", "Management Information"], ["BL", "Business Law"]]],
  ["Skills", 200, [["FR", "Financial Reporting"], ["AAF", "Audit, Assurance and Forensics"], ["TAX", "Taxation"], ["PM", "Performance Management"], ["PSAF", "Public Sector Accounting and Finance"], ["CSME", "Corporate Strategic Management and Ethics"]]],
  ["Professional", 300, [["CR", "Corporate Reporting"], ["SFM", "Strategic Financial Management"], ["AAAF", "Advanced Audit, Assurance and Forensics"], ["ATX", "Advanced Taxation"], ["CS", "Case Study"]]],
];

/** CIPM paper names are placeholders an admin should check against the current syllabus. */
export const CIPM: typeof ICAN = [
  ["Foundation", 100, [["IHRM", "Introduction to Human Resource Management"], ["BCOM", "Business Communication"], ["POM", "Principles of Management"], ["ECON", "Economics for HR Practitioners"]]],
  ["Intermediate", 200, [["ER", "Employee Resourcing"], ["LD", "Learning and Development"], ["OB", "Organisational Behaviour"], ["EREL", "Employee Relations"]]],
  ["Final", 300, [["SHRM", "Strategic Human Resource Management"], ["RM", "Reward Management"], ["LLER", "Labour Law and Employment Relations"], ["RES", "Research Methods in HR"]]],
];

type Q = [text: string, options: string[], key: number, topic: string, explanation: string];

/** A small checked set for ICAN Financial Accounting, so demo students have scores and topics. */
const ICAN_FA: Q[] = [
  ["Which accounting concept requires that revenue is recognised when earned, not when cash is received?", ["Going concern", "Accruals", "Consistency", "Prudence"], 1, "Accounting concepts",
    "The accruals concept matches income and expenses to the period they relate to, whatever the timing of cash."],
  ["Which of these is a non-current asset for a trading company?", ["Inventory", "Trade receivables", "Delivery van", "Cash at bank"], 2, "Statement of financial position",
    "A delivery van is held for use over more than one year, so it is non-current. The others are current assets."],
  ["A business buys goods on credit for ₦50,000. Which entry records it?", ["Dr Purchases, Cr Payables", "Dr Payables, Cr Purchases", "Dr Purchases, Cr Cash", "Dr Inventory, Cr Sales"], 0, "Double entry",
    "Purchases increase (debit) and the amount owed to the supplier increases (credit payables)."],
  ["Machinery costs ₦1,000,000, has no residual value and a 5-year life. What is straight-line depreciation a year?", ["₦100,000", "₦200,000", "₦250,000", "₦500,000"], 1, "Depreciation",
    "Straight line: (cost − residual value) ÷ useful life = 1,000,000 ÷ 5 = ₦200,000 a year."],
  ["Which error would NOT be revealed by a trial balance?", ["A debit entered twice", "An error of omission", "A single-sided entry", "A casting error in one account"], 1, "Errors and suspense",
    "If a transaction is left out completely, both sides are missing, so the trial balance still agrees."],
  ["Gross profit is ₦400,000 and expenses are ₦150,000. Net profit is:", ["₦550,000", "₦250,000", "₦150,000", "₦400,000"], 1, "Statement of profit or loss",
    "Net profit = gross profit − expenses = 400,000 − 150,000 = ₦250,000."],
  ["Under reducing balance, depreciation in later years is:", ["Higher than year one", "The same each year", "Lower than year one", "Zero"], 2, "Depreciation",
    "A fixed rate is applied to a falling carrying amount, so the charge falls each year."],
  ["Prepaid rent at the year end is shown as:", ["A current liability", "A current asset", "An expense in the next-year income", "Equity"], 1, "Accounting concepts",
    "Rent paid in advance gives a future benefit, so it is a current asset (a prepayment)."],
];

export async function seedPaths(db: DB, opts: { demo: boolean; uilId: string; ids: { student: string; super: string } }) {
  const [jamb] = await db.insert(s.institutions).values({ name: "JAMB (UTME)", shortCode: "JAMB", status: "live", kind: "jamb" }).returning();
  const jambCourses: Record<string, string> = {};
  for (const [code, title, compulsory] of JAMB_SUBJECTS) {
    const [row] = await db.insert(s.courses).values({ institutionId: jamb.id, code, title, compulsory: !!compulsory, status: "live", optionCount: 4 }).returning();
    jambCourses[code] = row.id;
  }

  async function body(name: string, shortCode: string, levels: typeof ICAN, status: "live" | "draft") {
    const [inst] = await db.insert(s.institutions).values({ name, shortCode, status, kind: "professional" }).returning();
    const ids: Record<string, string> = {};
    for (const [stage, level, papers] of levels) {
      for (const [code, title] of papers) {
        const [row] = await db.insert(s.courses).values({ institutionId: inst.id, code, title, stage, level, status: status === "live" ? "live" : "draft", optionCount: 4 }).returning();
        ids[code] = row.id;
      }
    }
    return { inst, ids };
  }
  const ican = await body("Institute of Chartered Accountants of Nigeria", "ICAN", ICAN, "live");
  const cipm = await body("Chartered Institute of Personnel Management of Nigeria", "CIPM", CIPM, "live");
  await db.insert(s.institutions).values([
    { name: "Chartered Institute of Bankers of Nigeria", shortCode: "CIBN", status: "draft", kind: "professional" },
    { name: "Association of National Accountants of Nigeria", shortCode: "ANAN", status: "draft", kind: "professional" },
    { name: "Chartered Institute of Taxation of Nigeria", shortCode: "CITN", status: "draft", kind: "professional" },
  ]);

  // Diet dates are the usual weeks; an admin adjusts them when the bodies publish timetables.
  const [icanMay] = await db.insert(s.examDiets).values([
    { institutionId: ican.inst.id, name: "May 2027 diet", startsOn: "2027-05-11", endsOn: "2027-05-13" },
    { institutionId: ican.inst.id, name: "November 2027 diet", startsOn: "2027-11-09", endsOn: "2027-11-11" },
  ]).returning();
  await db.insert(s.examDiets).values([
    { institutionId: cipm.inst.id, name: "April 2027 diet", startsOn: "2027-04-20", endsOn: "2027-04-22" },
    { institutionId: cipm.inst.id, name: "October 2027 diet", startsOn: "2027-10-19", endsOn: "2027-10-21" },
  ]);

  // ₦5,000 per cycle on every path. JAMB runs a year from today.
  const yearOn = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
  await db.insert(s.premiumPlans).values([
    { name: "2026/2027 first semester", label: "First semester 2026/2027", description: "Every quiz, exam simulation, explanation and flashcard until the semester ends.", priceNaira: 5000, endsOn: "2027-04-30", onSale: true, path: "university" },
    { name: "UTME 2027", label: "UTME 2027", description: "Everything for your UTME, for 12 months.", priceNaira: 5000, endsOn: yearOn, onSale: true, path: "jamb", institutionId: jamb.id },
    { name: "ICAN May 2027 diet", label: "ICAN, May 2027 diet", description: "Every paper at your level until the diet ends.", priceNaira: 5000, endsOn: "2027-05-13", onSale: true, path: "professional", institutionId: ican.inst.id },
    { name: "CIPM April 2027 diet", label: "CIPM, April 2027 diet", description: "Every paper at your level until the diet ends.", priceNaira: 5000, endsOn: "2027-04-22", onSale: true, path: "professional", institutionId: cipm.inst.id },
  ]);

  // A published paper for ICAN Financial Accounting so the professional path has something to sit.
  const faId = ican.ids["FA"];
  const topicIds = new Map<string, string>();
  for (const t of [...new Set(ICAN_FA.map((q) => q[3]))]) {
    const [row] = await db.insert(s.topics).values({ courseId: faId, name: t, position: topicIds.size }).returning();
    topicIds.set(t, row.id);
  }
  const [paper] = await db.insert(s.papers).values({ courseId: faId, session: "November 2025", examType: "exam", timeLimitMin: 15, status: "published", publishedAt: new Date() }).returning();
  const faQuestions: { id: string; key: number }[] = [];
  for (const [i, [text, options, key, topic, explanation]] of ICAN_FA.entries()) {
    const [q] = await db.insert(s.questions).values({ courseId: faId, topicId: topicIds.get(topic)!, text, options, correctOption: key, answerVerified: true, explanation, status: "approved", confidence: 0.97, sourceNumber: i + 1 }).returning();
    await db.insert(s.paperQuestions).values({ paperId: paper.id, questionId: q.id, position: i });
    faQuestions.push({ id: q.id, key });
  }

  if (opts.demo) await seedPartnersDemo(db, { ...opts, icanId: ican.inst.id, icanFoundation: ["BMF", "FA", "MI", "BL"].map((c) => ican.ids[c]), faId, paperId: paper.id, faQuestions, dietId: icanMay.id });
  return { jambId: jamb.id, icanId: ican.inst.id, faId };
}

const DEMO_IDS = {
  owner: "00000000-0000-4000-8000-000000000004",
  tutor: "00000000-0000-4000-8000-000000000005",
  tolu: "00000000-0000-4000-8000-000000000006",
};

const ICAN_STUDENTS = ["Adaeze Okafor", "Bolaji Fashola", "Chinedu Eze", "Damilola Ojo", "Efe Igbinedion", "Folake Adeyemi"];

async function seedPartnersDemo(
  db: DB,
  o: { uilId: string; ids: { student: string; super: string }; icanId: string; icanFoundation: string[]; faId: string; paperId: string; faQuestions: { id: string; key: number }[]; dietId: string },
) {
  await db.insert(s.users).values([
    { id: DEMO_IDS.owner, email: "funmi@finepoint.ng", firstName: "Funmi", surname: "Adewale", displayName: "Funmi Adewale", onboarded: true, passwordSet: true, inviteCode: "funmi01" },
    { id: DEMO_IDS.tutor, email: "segun@finepoint.ng", firstName: "Segun", surname: "Alade", displayName: "Segun Alade", onboarded: true, passwordSet: true, inviteCode: "segun01" },
    { id: DEMO_IDS.tolu, email: "tolu.bakare@students.unilorin.edu.ng", firstName: "Tolu", surname: "Bakare", displayName: "Tolu Bakare", institutionId: o.uilId, level: 200, path: "university", onboarded: true, passwordSet: true, inviteCode: "tolu001" },
  ]);
  const [centre] = await db
    .insert(s.partners)
    .values({
      kind: "centre", name: "FinePoint Tutors", code: "FINEPOINT", area: "Lekki", phone: "08031234567", stages: ["ICAN Foundation", "ICAN Skills"], institutionId: o.icanId,
      contactName: "Funmi Adewale", contactEmail: "funmi@finepoint.ng", status: "live", bankName: "Guaranty Trust Bank", bankCode: "058", accountLast4: "4821", accountName: "FINEPOINT TUTORS LTD",
      agreedAt: new Date(Date.now() - 40 * 864e5), linkOpens: 57, createdBy: o.ids.super,
    })
    .returning();
  const [amb] = await db
    .insert(s.partners)
    .values({ kind: "ambassador", name: "Tolu", code: "TOLU-UIL", institutionId: o.uilId, contactName: "Tolu Bakare", contactEmail: "tolu.bakare@students.unilorin.edu.ng", status: "live", bankName: "OPay Digital Services Limited (OPay)", bankCode: "999992", accountLast4: "1190", accountName: "TOLU BAKARE", agreedAt: new Date(Date.now() - 20 * 864e5), linkOpens: 23, createdBy: o.ids.super })
    .returning();
  await db.insert(s.partnerMembers).values([
    { partnerId: centre.id, userId: DEMO_IDS.owner, role: "owner", lastSeenAt: new Date() },
    { partnerId: centre.id, userId: DEMO_IDS.tutor, role: "tutor", stages: ["ICAN Foundation"], lastSeenAt: new Date(Date.now() - 2 * 864e5) },
    { partnerId: amb.id, userId: DEMO_IDS.tolu, role: "owner" },
  ]);

  await db.insert(s.discounts).values({ code: "RESUMPTION", label: "Resumption offer", percentOff: 20, startsAt: new Date(Date.now() - 864e5), endsAt: new Date(Date.now() + 30 * 864e5), maxUses: 500, firstPaymentOnly: true, createdBy: o.ids.super });

  const [icanPlan] = await db.select().from(s.premiumPlans).where(eq(s.premiumPlans.institutionId, o.icanId));
  const [uniPlan] = await db.select().from(s.premiumPlans).where(sql`${s.premiumPlans.path} = 'university'`);
  const until = new Date(`${icanPlan.endsOn}T23:59:59+01:00`);

  // ICAN Foundation students at FinePoint: most share scores, two have paid through the split.
  for (const [i, full] of ICAN_STUDENTS.entries()) {
    const [first, last] = full.split(" ");
    const id = `20000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
    const sharing = i !== 4;
    await db.insert(s.users).values({
      id, firstName: first, surname: last, displayName: full, institutionId: o.icanId, path: "professional", stage: "Foundation", dietId: o.dietId, onboarded: true, passwordSet: true,
      inviteCode: `ican${String(i).padStart(3, "0")}`, partnerId: centre.id, partnerSource: i % 2 ? "code" : "link", partnerAt: new Date(Date.now() - (30 - i * 3) * 864e5),
      shareScores: sharing, shareDecidedAt: new Date(),
    });
    await db.insert(s.userCourses).values(o.icanFoundation.map((courseId) => ({ userId: id, courseId })));
    // A handful of sittings of the FA paper, better for the earlier students; the last one hasn't practised.
    const sittings = i === 5 ? 0 : 3 + (i % 3);
    for (let k = 0; k < sittings; k++) {
      const at = new Date(Date.now() - (sittings - k) * 2 * 864e5 - i * 3600_000);
      const skill = 0.85 - i * 0.1 + k * 0.03;
      const answers = o.faQuestions.map((q, n) => {
        const right = ((n * 7 + k * 3 + i) % 10) / 10 < skill;
        return { questionId: q.id, chosenOption: right ? q.key : (q.key + 1) % 4, correct: right };
      });
      const correct = answers.filter((a) => a.correct).length;
      const [a] = await db.insert(s.attempts).values({
        userId: id, mode: "exam", courseId: o.faId, paperId: o.paperId, questionIds: o.faQuestions.map((q) => q.id), optionOrders: o.faQuestions.map(() => [0, 1, 2, 3]),
        timeLimitSec: 900, startedAt: new Date(at.getTime() - 480_000), submittedAt: at, score: correct, maxScore: answers.length, correctCount: correct, wrongCount: answers.length - correct, skippedCount: 0,
        timeTakenSec: 380 + i * 30, xpEarned: correct * 10, countsForBoard: true,
      }).returning();
      await db.insert(s.attemptAnswers).values(answers.map((x) => ({ ...x, attemptId: a.id, timeSpentMs: 45_000 })));
    }
    if (sittings) await db.insert(s.userCourseStats).values({ userId: id, courseId: o.faId, courseScore: Math.round((85 - i * 9) * 10) / 10, rankedAttempts: sittings });
    if (i < 2) await paidThroughSplit(db, { userId: id, planId: icanPlan.id, partnerId: centre.id, until, at: new Date(Date.now() - (10 - i) * 864e5) });
  }

  // Tolu's UNILORIN friends: first names only on the ambassador screens.
  for (const [i, full] of ["Kemi Lawal", "Ibrahim Sule", "Joy Nwachukwu"].entries()) {
    const [first, last] = full.split(" ");
    const id = `30000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
    await db.insert(s.users).values({ id, firstName: first, surname: last, displayName: full, institutionId: o.uilId, level: 100, path: "university", onboarded: true, inviteCode: `tolu${String(i).padStart(3, "0")}x`, partnerId: amb.id, partnerSource: "link", partnerAt: new Date(Date.now() - (12 - i * 4) * 864e5) });
    if (i === 0) await paidThroughSplit(db, { userId: id, planId: uniPlan.id, partnerId: amb.id, until: new Date(`${uniPlan.endsOn}T23:59:59+01:00`), at: new Date(Date.now() - 5 * 864e5) });
  }
}

/** A paid ₦5,000 payment with the partner's ₦500 commission, as a successful split leaves it. */
async function paidThroughSplit(db: DB, o: { userId: string; planId: string; partnerId: string; until: Date; at: Date }) {
  const [pay] = await db
    .insert(s.payments)
    .values({ userId: o.userId, planId: o.planId, reference: `iq-demo-${o.userId}`, amountNaira: 5000, fullPriceNaira: 5000, status: "paid", channel: "card", paidAt: o.at, createdAt: o.at, partnerId: o.partnerId, commissionNaira: 500 })
    .returning();
  await db.insert(s.premiumGrants).values({ userId: o.userId, planId: o.planId, source: "paystack", paymentId: pay.id, until: o.until, createdAt: o.at });
  await db.insert(s.commissions).values({ partnerId: o.partnerId, paymentId: pay.id, userId: o.userId, amountNaira: 500, createdAt: o.at });
}
