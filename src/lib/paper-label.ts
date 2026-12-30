/**
 * How a paper is named in the admin screens, by path:
 *   university   → "GST 111, 2019/2020 exam"
 *   jamb         → "JAMB Mathematics, UTME 2019"
 *   professional → "ICAN FA, May 2024 diet"
 * `session` holds the academic session, the UTME year or the diet ("May 2024") respectively.
 */
export type PaperKind = "university" | "jamb" | "professional";

export const examWord = (t: string) => (t === "post_utme" ? "Post-UTME" : t === "test" ? "CA" : "exam");

export function paperLabel(p: { kind?: PaperKind | null; code: string; title?: string | null; body?: string | null; session: string; examType: string }) {
  if (p.kind === "jamb") return `JAMB ${p.title ?? p.code}, UTME ${p.session}`;
  if (p.kind === "professional") return `${p.body ? `${p.body} ` : ""}${p.code}, ${p.session} diet`;
  return `${p.code}, ${p.session} ${examWord(p.examType)}`;
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** Session format each path stores, checked on the server and in the form. */
export const SESSION_FORMAT: Record<PaperKind, { re: RegExp; hint: string }> = {
  university: { re: /^\d{4}\/\d{4}$/, hint: "Use the form 2023/2024" },
  jamb: { re: /^(19|20)\d{2}$/, hint: "Use the UTME year, like 2019" },
  professional: { re: new RegExp(`^(${MONTHS.join("|")}) (19|20)\\d{2}$`), hint: "Use the diet, like May 2024" },
};
