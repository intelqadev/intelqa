/**
 * Tutorial centres and ambassadors: their codes and links, who belongs to whom, and setup invites.
 * Money (the Paystack split and commissions) lives in paystack.ts; this file only decides who a student's partner is.
 */
import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail } from "../lib/http";
import { initials } from "../lib/names";
import { appUrl } from "@/lib/hosts";
import type { User } from "../types";

const { partners, partnerMembers, partnerInvites, payments, users, institutions } = schema;

export type Partner = typeof partners.$inferSelect;

/** Codes are short readable words: upper case, A–Z, 0–9 and "-". */
export const CODE_RE = /^[A-Z0-9](?:[A-Z0-9-]{1,22}[A-Z0-9])$/;
export const normaliseCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "-");

export const partnerLink = (code: string) => appUrl(`/r/${code}`);
export const inviteLink = (token: string) => appUrl(`/invite/${token}`);

export const INVITE_DAYS = 14;

export async function partnerByCode(code: string) {
  const c = normaliseCode(code);
  if (!CODE_RE.test(c)) return null;
  const [p] = await db.select().from(partners).where(eq(partners.code, c));
  return p ?? null;
}

export async function partnerById(id: string) {
  const [p] = /^[0-9a-f-]{36}$/i.test(id) ? await db.select().from(partners).where(eq(partners.id, id)) : [];
  return p ?? null;
}

/** What a link page may show about a partner: nothing private, no bank or contact details. */
export async function publicPartner(p: Partner) {
  const [inst] = p.institutionId ? await db.select({ kind: institutions.kind }).from(institutions).where(eq(institutions.id, p.institutionId)) : [];
  return {
    code: p.code,
    kind: p.kind,
    name: p.name,
    area: p.area,
    logoUrl: p.logoUrl,
    initials: initials(p.name),
    stage: p.stages[0],
    path: inst?.kind ?? null,
    live: p.status === "live",
    paused: p.status === "paused",
  };
}

/** Is the code free? If not, a close one that is ("APEX-LEKKI", "APEX2"). */
export async function checkCode(code: string, area?: string | null) {
  const c = normaliseCode(code);
  if (!CODE_RE.test(c)) return { free: false, suggestion: undefined, invalid: true };
  const taken = async (x: string) => (await db.$count(partners, eq(partners.code, x))) > 0;
  if (!(await taken(c))) return { free: true, suggestion: undefined, invalid: false };
  const word = area ? normaliseCode(area).replace(/[^A-Z0-9]/g, "").slice(0, 10) : "";
  const tries = [...(word ? [`${c}-${word}`] : []), ...Array.from({ length: 20 }, (_, i) => `${c}${i + 2}`)];
  for (const t of tries) if (CODE_RE.test(t) && !(await taken(t))) return { free: false, suggestion: t, invalid: false };
  return { free: false, suggestion: undefined, invalid: false };
}

/** The partner a signed-in user runs or works for, if any. A user belongs to one partner at a time. */
export async function membershipOf(userId: string) {
  const [row] = await db
    .select({ member: partnerMembers, partner: partners })
    .from(partnerMembers)
    .innerJoin(partners, eq(partners.id, partnerMembers.partnerId))
    .where(eq(partnerMembers.userId, userId))
    .orderBy(asc(partnerMembers.createdAt))
    .limit(1);
  return row ?? null;
}

export async function hasPaid(userId: string) {
  return (await db.$count(payments, and(eq(payments.userId, userId), eq(payments.status, "paid")))) > 0;
}

/**
 * Ties a student to a partner. The first link or code wins and only an admin changes it after that,
 * and never once the student has paid: the split on that payment already went somewhere.
 */
export async function attachPartner(user: User, code: string, source: "link" | "code") {
  if (user.partnerId) {
    const [current] = await db.select({ name: partners.name }).from(partners).where(eq(partners.id, user.partnerId));
    fail(409, `You're already with ${current?.name ?? "a partner"}.`);
  }
  const p = await partnerByCode(code);
  if (!p || p.status === "invited" || p.status === "setting_up") fail(404, "We couldn't find that code. Check it with your centre.");
  if (p.status === "paused") fail(409, `${p.name} isn't taking new students on IntelQA right now.`);
  if (await hasPaid(user.id)) fail(409, "A partner code can only be added before your first payment.");
  const own = await db.$count(partnerMembers, and(eq(partnerMembers.partnerId, p.id), eq(partnerMembers.userId, user.id)));
  if (own) fail(422, "That's your own code. Share it with your students instead.");
  // Only if still unset: two tabs racing can't both pick a partner.
  const [row] = await db
    .update(users)
    .set({ partnerId: p.id, partnerSource: source, partnerAt: new Date() })
    .where(and(eq(users.id, user.id), sql`${users.partnerId} is null`))
    .returning({ id: users.id });
  if (!row) fail(409, "You already have a partner.");
  return p;
}

/** A setup link for an owner or a tutor, good for 14 days and one use. */
export async function createInvite(opts: { partnerId: string; email: string | null; role: "owner" | "tutor"; stages?: string[]; createdBy: string }) {
  const token = randomBytes(24).toString("base64url").slice(0, 32);
  await db.insert(partnerInvites).values({
    token,
    partnerId: opts.partnerId,
    email: opts.email?.trim().toLowerCase() || null,
    role: opts.role,
    stages: opts.stages ?? [],
    expiresAt: new Date(Date.now() + INVITE_DAYS * 864e5),
    createdBy: opts.createdBy,
  });
  return token;
}

/**
 * How a partner sees a student's level: "ICAN Foundation", "UTME", "200L".
 * Centres pick these same labels as their stages, so they filter by them.
 */
export function stageLabel(u: Pick<User, "path" | "stage" | "level">, inst: { shortCode: string } | null | undefined) {
  if (u.path === "professional") return [inst?.shortCode, u.stage].filter(Boolean).join(" ") || null;
  if (u.path === "jamb") return "UTME";
  return u.level ? `${u.level}L` : null;
}

/** Institutions by id, for labelling lists in one query. */
export async function institutionsById(ids: (string | null)[]) {
  const want = [...new Set(ids.filter((x): x is string => !!x))];
  const rows = want.length ? await db.select().from(institutions).where(inArray(institutions.id, want)) : [];
  return new Map(rows.map((r) => [r.id, r]));
}
