import type { MeX } from "./types";

/** "Computer Science, 100 level, Ilorin", or the exam the student is preparing for. */
export function whoLine(me: MeX) {
  if (me.path === "professional") return [[me.institution?.shortCode, me.stage].filter(Boolean).join(" "), me.diet?.name.replace(/\s*diet$/i, "")].filter(Boolean).join(", ");
  if (me.path === "jamb") return ["JAMB", me.examDate ? `UTME ${new Date(me.examDate).getFullYear()}` : null].filter(Boolean).join(", ");
  const school = me.institution?.name.replace(/^University of\s+/i, "") ?? null;
  return [me.department?.name, me.level ? `${me.level} level` : null, school].filter(Boolean).join(", ");
}

/** "University of Ilorin, 100 level", "ICAN Foundation, May 2027" or "JAMB, UTME 2027". */
export function preparingLine(me: MeX) {
  if (me.path === "professional") return [[me.institution?.shortCode, me.stage].filter(Boolean).join(" "), me.diet?.name.replace(/\s*diet$/i, "")].filter(Boolean).join(", ");
  if (me.path === "jamb") return ["JAMB", me.examDate ? `UTME ${new Date(me.examDate).getFullYear()}` : null].filter(Boolean).join(", ");
  return [me.institution?.name, me.level ? `${me.level} level` : null].filter(Boolean).join(", ");
}
