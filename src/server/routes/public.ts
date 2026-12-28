import { Hono } from "hono";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail } from "../lib/http";
import { checkDiscount, discountByCode } from "../services/discounts";
import { partnerByCode, partnerLink, publicPartner } from "../services/partners";
import type { AppEnv } from "../types";

const { partnerInvites, partners, institutions } = schema;

/** No sign-in: what link pages (/r, /d, /invite) show before anyone has an account. */
export const publicRoutes = new Hono<AppEnv>();

/** GET /public/partner/:code — "Joining through FinePoint Tutors". */
publicRoutes.get("/partner/:code", async (c) => {
  const p = await partnerByCode(c.req.param("code"));
  // A partner still setting up has no working link yet.
  if (!p || p.status === "invited" || p.status === "setting_up") fail(404, "We couldn't find that code. Check it with your centre.");
  await db.update(partners).set({ linkOpens: sql`${partners.linkOpens} + 1` }).where(eq(partners.id, p.id));
  return c.json(await publicPartner(p));
});

/** GET /public/discount/:code — the offer, and whether it can still be used. */
publicRoutes.get("/discount/:code", async (c) => {
  const d = await discountByCode(c.req.param("code"));
  if (!d) fail(404, "We couldn't find that offer.");
  const check = await checkDiscount(d);
  return c.json({ code: d.code, label: d.label, percentOff: d.percentOff, nairaOff: d.nairaOff, path: d.path, endsAt: d.endsAt, valid: check.valid, ...(check.reason ? { reason: check.reason } : {}) });
});

/** GET /public/invite/:token — the setup link for a centre owner, a tutor or an ambassador. */
publicRoutes.get("/invite/:token", async (c) => {
  const [row] = await db.select({ i: partnerInvites, p: partners }).from(partnerInvites).innerJoin(partners, eq(partners.id, partnerInvites.partnerId)).where(eq(partnerInvites.token, c.req.param("token")));
  if (!row) fail(404, "This setup link isn't valid. Ask IntelQA for a new one.");
  const [inst] = row.p.institutionId ? await db.select({ name: institutions.name }).from(institutions).where(eq(institutions.id, row.p.institutionId)) : [];
  return c.json({
    institutionName: inst?.name ?? null,
    link: partnerLink(row.p.code),
    kind: row.p.kind,
    partnerName: row.p.name,
    code: row.p.code,
    commissionNaira: row.p.commissionNaira,
    role: row.i.role,
    expired: row.i.expiresAt < new Date(),
    used: !!row.i.usedAt,
    email: row.i.email,
  });
});

/* ── "Book a session" on the site ── */

const BOOKINGS_PER_HOUR = 5;
const recent = new Map<string, number[]>();

/** In-memory, per server instance: enough to stop a form being hammered, not a hard limit. */
function tooMany(ip: string) {
  const now = Date.now();
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (hits.length >= BOOKINGS_PER_HOUR) return true;
  hits.push(now);
  recent.set(ip, hits);
  if (recent.size > 5000) recent.clear();
  return false;
}

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

const BookingBody = z.object({
  kind: z.enum(["demo", "centre", "school", "student"], { message: "Tell us what the session is for" }),
  name: z.string().trim().min(2, "Add your name").max(80, "That name is too long"),
  email: z.string().trim().email("Check your email address").max(160),
  // Nigerian (0803…, +234…) or international, with spaces or dashes.
  phone: z.string().trim().regex(/^\+?[\d\s\-()]{7,20}$/, "Check your phone number"),
  organisation: opt(120),
  role: opt(80),
  interest: opt(80),
  preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date").optional().nullable(),
  preferredTime: z.enum(["Morning", "Afternoon", "Evening"]).optional().nullable(),
  message: z.string().trim().max(1000, "Keep the message under 1,000 characters").optional().transform((v) => v || null),
  /** Honeypot: people never see it, bots fill it. */
  website: z.string().optional(),
});

/** POST /public/bookings — a request for a call or demo. */
publicRoutes.post("/bookings", async (c) => {
  const ip = c.req.header("x-forwarded-for")?.split(",")[0].trim() || c.req.header("x-real-ip") || "unknown";
  if (tooMany(ip)) fail(429, "You've sent a few requests already. Try again in an hour, or email us.");
  const raw = await c.req.json().catch(() => null);
  const r = BookingBody.safeParse(raw);
  if (!r.success) fail(422, r.error.issues[0]?.message ?? "Check the form and try again.");
  const { website, ...body } = r.data;
  // Bots get the same answer as people, so they don't learn to skip the field.
  if (website) return c.json({ ok: true, id: crypto.randomUUID() });
  const [row] = await db
    .insert(schema.sessionBookings)
    .values({ ...body, email: body.email.toLowerCase(), preferredDate: body.preferredDate ?? null, preferredTime: body.preferredTime ?? null })
    .returning({ id: schema.sessionBookings.id });
  return c.json({ ok: true, id: row.id }, 201);
});

/** GET /public/friend/:inviteCode — "Dayo Alabi invited you" on /join/CODE. Name and school only. */
publicRoutes.get("/friend/:inviteCode", async (c) => {
  const [row] = await db
    .select({ u: schema.users, dept: schema.departments.name, inst: institutions.shortCode })
    .from(schema.users)
    .leftJoin(schema.departments, eq(schema.departments.id, schema.users.departmentId))
    .leftJoin(institutions, eq(institutions.id, schema.users.institutionId))
    .where(eq(schema.users.inviteCode, c.req.param("inviteCode")));
  if (!row || row.u.suspended || !row.u.displayName) fail(404, "That invite link isn't valid");
  return c.json({ name: row.u.displayName, firstName: row.u.firstName ?? row.u.displayName.split(" ")[0], department: row.dept, level: row.u.level, institution: row.inst });
});
