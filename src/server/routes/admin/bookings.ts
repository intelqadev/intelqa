import { Hono } from "hono";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "../../db/client";
import { fail, parse } from "../../lib/http";
import type { AppEnv } from "../../types";

const { sessionBookings } = schema;

/** Super admins only (see index.ts): "Book a session" requests from the site. */
export const adminBookingRoutes = new Hono<AppEnv>();

const Status = z.enum(["new", "contacted", "done"]);

adminBookingRoutes.get("/", async (c) => {
  const status = parse(Status.optional(), c.req.query("status") || undefined);
  const rows = await db.select().from(sessionBookings).where(status ? eq(sessionBookings.status, status) : undefined).orderBy(desc(sessionBookings.createdAt)).limit(500);
  return c.json({ rows });
});

adminBookingRoutes.patch("/:id", async (c) => {
  const { status } = parse(z.object({ status: Status }), await c.req.json());
  const [row] = z.string().uuid().safeParse(c.req.param("id")).success
    ? await db.update(sessionBookings).set({ status }).where(eq(sessionBookings.id, c.req.param("id"))).returning()
    : [];
  if (!row) fail(404, "Booking not found");
  return c.json(row);
});
