"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { ErrorLine, Filters, Header, Hero, LoadError, Page, errText } from "@/components/admin/kit";
import { Skeleton, Tag } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";

type Report = {
  questionId: string;
  n: number;
  reasons: string[];
  /** Per-reason counts, when the server sends them. */
  reasonCounts?: Record<string, number>;
  notes: string[];
  latest: string;
  text: string;
  autoHidden: boolean;
  courseCode: string;
  number?: number | null;
};
const REASON: Record<string, string> = { wrong_key: "The answer is wrong", unclear_explanation: "Explanation", typo: "A typo or missing option", other: "Something else" };
type Tab = "open" | "resolved" | "dismissed";

/** K22: reported questions, most-reported first. */
export default function Reports() {
  const [status, setStatus] = useState<Tab>("open");
  const { data, error, reload } = useApi<{ reports: Report[] }>(`/admin/questions/reports/queue?status=${status}`);
  const open = useApi<{ reports: Report[] }>("/admin/questions/reports/queue?status=open");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const openCount = open.data?.reports.length;

  async function dismiss(id: string) {
    setBusy(id);
    setErr(null);
    try {
      await api(`/admin/questions/${id}/reports/dismiss`, { method: "POST" });
      reload();
      open.reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  const reasonLine = (r: Report) => {
    const parts = r.reasons.map((x) => `${REASON[x] ?? x}${r.reasonCounts?.[x] != null ? `, ${r.reasonCounts[x]}` : ""}`);
    return `${r.n} report${r.n === 1 ? "" : "s"}. ${parts.join(". ")}${parts.length ? "." : ""}`;
  };

  return (
    <>
      <Header title="Reports" />
      <Page>
        <Filters
          value={status}
          onChange={setStatus}
          options={[
            { value: "open", label: openCount != null ? `Open, ${openCount}` : "Open" },
            { value: "resolved", label: "Fixed" },
            { value: "dismissed", label: "Dismissed" },
          ]}
        />
        {err && <ErrorLine>{err}</ErrorLine>}
        {error && !data ? (
          <LoadError onRetry={reload} />
        ) : !data ? (
          <div className="flex flex-col gap-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[112px] w-full rounded-[20px]" />)}</div>
        ) : !data.reports.length ? (
          <Hero glyph="check" title={status === "open" ? "No open reports" : status === "resolved" ? "Nothing fixed yet" : "Nothing dismissed"}>
            When a student reports a question, it shows up here with their reasons.
          </Hero>
        ) : (
          <ul className="flex flex-col gap-4">
            {data.reports.map((r) => (
              <li key={r.questionId} className="flex flex-col gap-4 rounded-[20px] border-[1.5px] border-line bg-surface px-5 py-5 md:flex-row md:items-center lg:px-6">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-bold">{r.courseCode}{r.number ? `, question ${r.number}` : ""}</span>
                    {r.autoHidden && <Tag tone="bad">Hidden by reports</Tag>}
                  </div>
                  <strong className="text-[18px] leading-snug lg:text-[19px]"><MathText text={r.text} /></strong>
                  <span className="text-[14px] text-ink2">{reasonLine(r)}</span>
                  {r.notes[0] && <span className="truncate text-[14px] text-ink3">“{r.notes[0]}”{r.notes.length > 1 ? ` and ${r.notes.length - 1} more` : ""}</span>}
                </div>
                <div className="flex flex-none gap-2.5">
                  {status === "open" && (
                    <Button kind="secondary" size="md" className="h-12" loading={busy === r.questionId} working="Dismissing" onClick={() => dismiss(r.questionId)}>Dismiss</Button>
                  )}
                  <ButtonLink href={`/admin/bank/question?id=${r.questionId}`} size="md" className="h-12">Open and fix</ButtonLink>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Page>
    </>
  );
}
