import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { fail, parse } from "../../lib/http";
import { discountStatus, offerText } from "../../services/discounts";
import { normaliseCode } from "../../services/partners";
import { appUrl } from "@/lib/hosts";
import type { AppEnv } from "../../types";

const { discounts, payments } = schema;

/** Super admins only (see index.ts): /d/CODE offers. */
export const adminDiscountRoutes = new Hono<AppEnv>();

adminDiscountRoutes.get("/", async (c) => {
  const rows = await db
    .select({
      d: discounts,
      uses: sql<number>`(select count(*)::int from ${payments} p where p.discount_id = "discounts"."id" and p.status = 'paid')`,
      given: sql<number>`(select coalesce(sum(p.discount_naira), 0)::int from ${payments} p where p.discount_id = "discounts"."id" and p.status = 'paid')`,
    })
    .from(discounts)
    .orderBy(desc(discounts.createdAt));
  return c.json({
    rows: rows.map(({ d, uses, given }) => ({
      id: d.id,
      code: d.code,
      label: d.label,
      offer: offerText(d),
      percentOff: d.percentOff,
      nairaOff: d.nairaOff,
      path: d.path,
      startsAt: d.startsAt,
      endsAt: d.endsAt,
      uses,
      maxUses: d.maxUses,
      firstPaymentOnly: d.firstPaymentOnly,
      givenNaira: given,
      status: discountStatus(d),
      link: appUrl(`/d/${d.code}`),
    })),
  });
});

const Body = z
  .object({
    code: z.string().trim().min(2).max(24),
    label: z.string().trim().min(2).max(80),
    percentOff: z.number().int().min(1).max(90).nullish(),
    nairaOff: z.number().int().min(50).max(50_000).nullish(),
    path: z.enum(["university", "jamb", "professional"]).nullish(),
    startsAt: z.string().datetime({ offset: true }).optional(),
    endsAt: z.string().datetime({ offset: true }).nullish(),
    maxUses: z.number().int().min(1).nullish(),
    firstPaymentOnly: z.boolean().default(true),
  })
  .refine((b) => !!b.percentOff !== !!b.nairaOff, { message: "Give a percentage or a naira amount off, not both", path: ["percentOff"] });

adminDiscountRoutes.post("/", async (c) => {
  const body = parse(Body, await c.req.json());
  const code = normaliseCode(body.code);
  if (!/^[A-Z0-9](?:[A-Z0-9-]{0,22}[A-Z0-9])$/.test(code)) fail(422, "Use letters, numbers and dashes in the code");
  if (await db.$count(discounts, eq(discounts.code, code))) fail(409, "That code is taken. Try another.");
  const startsAt = body.startsAt ? new Date(body.startsAt) : new Date();
  const endsAt = body.endsAt ? new Date(body.endsAt) : null;
  if (endsAt && endsAt <= startsAt) fail(422, "The offer has to end after it starts");
  const [d] = await db
    .insert(discounts)
    .values({ code, label: body.label, percentOff: body.percentOff ?? null, nairaOff: body.nairaOff ?? null, path: body.path ?? null, startsAt, endsAt, maxUses: body.maxUses ?? null, firstPaymentOnly: body.firstPaymentOnly, createdBy: c.get("user").id })
    .returning();
  return c.json({ id: d.id, code: d.code, link: appUrl(`/d/${d.code}`) }, 201);
});

/** POST /admin/discounts/:id/off — stops the offer now. Payments already made keep their price. */
adminDiscountRoutes.post("/:id/off", async (c) => {
  const [d] = await db.update(discounts).set({ active: false }).where(and(eq(discounts.id, c.req.param("id")), eq(discounts.active, true))).returning({ id: discounts.id });
  if (!d) fail(404, "That offer is already off");
  return c.json({ status: "off" });
});
