import type { Result } from "@/lib/types";

/** The result may carry a display title ("MTH 101, 2023 exam"); older servers don't send one. */
export type ResultMore = Result & { title?: string | null };

const WHAT: Record<string, string> = { exam: "exam", challenge: "challenge", drill: "quick drill", topic: "topic practice", retry: "retry mistakes", daily: "today's challenge", quiz: "quiz" };

/** "MTH 101, 2023 exam" when the server names it, else "MTH 101, exam". */
export function resultTitle(r: ResultMore) {
  return r.title || `${r.course.code}, ${WHAT[r.mode] ?? "practice"}`;
}
