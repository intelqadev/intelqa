"use client";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { Action, Cell, Header, Hero, LoadError, Page, Panel, Row, Stat, Stats, Status, Table, useMyCourses } from "@/components/admin/kit";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/kit";
import { LETTERS } from "@/shared/game";

type Dash = {
  waiting: { inReview: number; failed: number; reports: number; liveQuestions: number };
  week: Record<string, number | null>;
  recentUploads: { id: string; code: string; session: string; status: string; created_at: string; pages: number; error: string | null; exam_type?: string; uploaded_by?: string }[];
  suspectKeys: { id: string; text: string; course_code: string; session: string | null; number: number | null; key: number; top: number; top_pct: number; key_pct: number }[];
};

/** "Up 38", "Down 1 point": the change against last week, in words. */
function change(now: number | null | undefined, prev: number | null | undefined, unit = "") {
  if (now == null || prev == null) return null;
  const d = Math.round(now - prev);
  if (d === 0) return { text: "Same as last week", up: true };
  const n = Math.abs(d);
  return { text: `${d > 0 ? "Up" : "Down"} ${n.toLocaleString()}${unit ? ` ${unit}${n === 1 ? "" : "s"}` : ""}`, up: d > 0 };
}

/** K3 dashboard, K4 first time, with the loading and error states. */
export default function Dashboard() {
  const { me } = useAuth();
  const { data, error, reload } = useApi<Dash>("/admin/dashboard");
  const { data: courses } = useMyCourses();
  const h = new Date().getHours();
  const hello = `${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${me?.firstName ?? ""}`;
  const codes = courses?.courses.map((c) => c.code) ?? [];
  const scope = codes.length > 3 ? `${codes.slice(0, 3).join(", ")} and ${codes.length - 3} more` : codes.join(", ");

  if (!data) {
    return (
      <>
        <Header title={hello} />
        <Page>
          {error ? (
            <LoadError onRetry={reload} />
          ) : (
            <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading">
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[104px] rounded-[20px]" />)}
              </div>
              <div className="grid gap-5 lg:grid-cols-[1.65fr_1fr]">
                <Skeleton className="h-[280px] rounded-[20px]" />
                <Skeleton className="h-[280px] rounded-[20px]" />
              </div>
            </div>
          )}
        </Page>
      </>
    );
  }

  // K4: nothing uploaded and nothing live yet.
  if (!data.recentUploads.length && data.waiting.liveQuestions === 0) {
    return (
      <>
        <Header title={hello} />
        <Page>
          <Hero tone="sky" glyph="download" title="Upload your first past paper" action={<ButtonLink href="/admin/uploads/new" size="md" className="h-12">Upload a paper</ButtonLink>}>
            Photos from your phone work. So do scanned PDFs and Word files.
          </Hero>
        </Page>
      </>
    );
  }

  const w = data.week;
  const week = [
    { label: "Active students", value: w.active, d: change(w.active, w.active_prev) },
    { label: "Tests", value: w.sessions, d: change(w.sessions, w.sessions_prev) },
    { label: "Average", value: w.avg_score != null ? `${w.avg_score}%` : "–", d: change(w.avg_score, w.avg_score_prev, "point") },
  ];
  const suspect = data.suspectKeys[0];

  return (
    <>
      <Header title={hello} sub={scope || undefined}>
        <Action href="/admin/uploads/new" icon="plus">Upload a paper</Action>
      </Header>
      <Page>
        <Stats>
          <Stat label="Papers to review" value={data.waiting.inReview} href="/admin/review" />
          <Stat label="Questions reported" value={data.waiting.reports} href="/admin/reports" />
          <Stat
            label={data.waiting.failed === 1 ? "Failed upload" : "Failed uploads"}
            value={data.waiting.failed}
            note={data.waiting.failed ? "Needs new pages" : undefined}
            tone="bad"
            href="/admin/uploads?status=failed"
          />
          <Stat label="Live questions" value={data.waiting.liveQuestions.toLocaleString()} href="/admin/bank" />
        </Stats>

        <div className="grid items-start gap-5 lg:grid-cols-[1.65fr_1fr]">
          <Panel title="Latest uploads" action={<ButtonLink href="/admin/uploads" kind="quiet" size="sm">All uploads</ButtonLink>}>
            <Table cols={[{ label: "Paper" }, { label: "Uploaded by" }, { label: "Status" }]} minWidth={460}>
              {data.recentUploads.map((u) => (
                <Row key={u.id} href={`/admin/uploads/view?id=${u.id}`} label={`${u.code}, ${u.session}`}>
                  <Cell strong>{u.code}, {u.session} {u.exam_type === "test" ? "CA" : u.exam_type === "post_utme" ? "Post-UTME" : "exam"}</Cell>
                  <Cell>{u.uploaded_by}</Cell>
                  <Cell><Status s={u.status} /></Cell>
                </Row>
              ))}
            </Table>
          </Panel>

          <div className="flex flex-col gap-5">
            <Panel title="This week">
              <div className="grid grid-cols-3 gap-3">
                {week.map((s) => (
                  <div key={s.label} className="flex flex-col gap-0.5">
                    <span className="text-[14px] text-ink2">{s.label}</span>
                    <strong className="text-[20px] font-extrabold tabular">{typeof s.value === "number" ? s.value.toLocaleString() : (s.value ?? 0)}</strong>
                    {s.d && <span className={`text-[13px] font-bold ${s.d.up ? "text-ok-text" : "text-bad-text"}`}>{s.d.text}</span>}
                  </div>
                ))}
              </div>
            </Panel>

            {suspect && (
              <Panel title="Answers that may be wrong">
                {data.suspectKeys.map((s) => (
                  <div key={s.id} className="flex gap-3 rounded-[14px] bg-flag-tint px-4 py-3.5">
                    <span className="mt-0.5 text-flag-text"><Icon name="report" size={20} /></span>
                    <div className="flex flex-col gap-1">
                      <strong className="text-[15px] text-flag-text">{s.course_code}{s.number ? `, question ${s.number}` : ""}</strong>
                      <span className="text-[14px] leading-snug text-ink">
                        {s.top_pct}% of students pick {LETTERS[s.top]}, but the key says {LETTERS[s.key]}. That usually means the key is wrong.
                      </span>
                    </div>
                  </div>
                ))}
                <ButtonLink href={`/admin/bank/question?id=${suspect.id}`} kind="secondary" size="md" full className="h-12">
                  {data.suspectKeys.length > 1 ? "Open the first one" : "Open question"}
                </ButtonLink>
              </Panel>
            )}
          </div>
        </div>
      </Page>
    </>
  );
}
