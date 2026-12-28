import { createMiddleware } from "hono/factory";
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { fail } from "../lib/http";
import { membershipOf } from "../services/partners";
import type { AppEnv } from "../types";

/**
 * Lets in people who run or work for a centre, and ambassadors, and loads their partner. With
 * role "owner", tutors are turned away: money, bank details, staff and the profile are the owner's.
 */
export const requirePartner = (role?: "owner") =>
  createMiddleware<AppEnv>(async (c, next) => {
    const m = await membershipOf(c.get("user").id);
    if (!m) fail(403, "This page is for IntelQA partners. Use the setup link you were sent.");
    if (role === "owner" && m.member.role !== "owner") fail(403, "Only the centre's owner can see this.");
    // "Last seen" on the staff list; written at most every five minutes.
    if (!m.member.lastSeenAt || Date.now() - m.member.lastSeenAt.getTime() > 5 * 60_000) {
      await db.update(schema.partnerMembers).set({ lastSeenAt: new Date() }).where(eq(schema.partnerMembers.id, m.member.id));
    }
    c.set("partner", m.partner);
    c.set("member", m.member);
    await next();
  });
