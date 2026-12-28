import { fail } from "./http";

/** "Aisha Bello" → "AB". Used for avatars wherever there's no photo. */
export const initials = (name: string | null | undefined) =>
  (name ?? "?").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

/** First name only, for places that must not show a full name (ambassador lists). */
export const firstNameOf = (u: { firstName: string | null; displayName: string | null }) => u.firstName ?? u.displayName?.split(" ")[0] ?? "Student";

/** Whole days from today (Lagos) to a YYYY-MM-DD date; negative once it has passed. */
export function daysUntil(isoDate: string, today: string) {
  return Math.round((Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 864e5);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2027-05-11" → "May 2027". */
export const monthYear = (isoDate: string) => `${MONTHS[Number(isoDate.slice(5, 7)) - 1]} ${isoDate.slice(0, 4)}`;

/** Money as people write it: ₦5,000. */
export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

const NAME_RE = /^[\p{L}][\p{L}'\-. ]*$/u;
const BLOCKED = /(goat|king|queen|boss|admin|official|xxx|fuck|shit|bitch)/i;

/**
 * The user columns a name edit changes. The first name is approved straight away if it passes the word
 * filter; later changes wait for moderation, at most once every 30 days.
 */
export function nameChange(
  user: { firstName: string | null; surname: string | null; displayName: string | null; nameChangedAt: Date | null },
  firstName: string | undefined,
  surname: string | undefined,
): { firstName?: string; surname?: string; displayName?: string; pendingDisplayName?: string; nameChangedAt?: Date } {
  if (!firstName && !surname) return {};
  const first = (firstName ?? user.firstName ?? "").trim();
  const last = (surname ?? user.surname ?? "").trim();
  const full = `${first} ${last}`.trim();
  if (!NAME_RE.test(first) || !NAME_RE.test(last)) fail(422, "Use letters only, as your name appears on your school ID");
  if (!user.displayName) {
    if (BLOCKED.test(full)) fail(422, "Use your real name. Nicknames aren't allowed on leaderboards.");
    return { firstName: first, surname: last, displayName: full };
  }
  if (full === user.displayName) return {};
  if (user.nameChangedAt && Date.now() - user.nameChangedAt.getTime() < 30 * 864e5) fail(429, "You can change your name once every 30 days");
  return { pendingDisplayName: full, nameChangedAt: new Date() };
}
