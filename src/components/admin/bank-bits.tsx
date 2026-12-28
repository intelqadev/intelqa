/** What a student's report says, in words ("The answer is wrong"). */
export const REPORT_REASON: Record<string, string> = {
  wrong_key: "The answer is wrong",
  unclear_explanation: "The explanation doesn't match",
  typo: "There is a typo",
  other: "Something else",
};
export const reportReason = (r: string) => REPORT_REASON[r] ?? r.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
