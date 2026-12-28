"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { ErrorLine, Field, Header, LoadError, Page, Panel, Select, Stat, Stats, inputCls, useMyCourses } from "@/components/admin/kit";
import { QuestionEditor, type AdminQuestion } from "@/components/admin/question-editor";
import { CropModal } from "@/components/admin/crop";
import { reportReason } from "@/components/admin/bank-bits";
import { Banner, Bar, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";
import { LETTERS } from "@/shared/game";

type QStats = {
  question: AdminQuestion & { courseId: string; autoHidden: boolean };
  attempts: number;
  correctPct: number | null;
  optionStats: { letter: string; text: string; picks: number; pct: number; isKey: boolean }[];
  keyWarning: boolean;
  reports: { id: string; reason: string; note: string | null; status: string; createdAt: string; name: string }[];
  papers: { id: string; session: string; examType: string; position: number }[];
};

export default function QuestionPage() {
  return (
    <Suspense>
      <Question />
    </Suspense>
  );
}

function Question() {
  const sp = useSearchParams();
  if (sp.get("new")) return <NewQuestion initialCourse={sp.get("course") ?? ""} />;
  return <Existing id={sp.get("id") ?? ""} />;
}

const back = { href: "/admin/bank", label: "Question bank" };

/** K14: one question, how students answer it, and what they reported. */
function Existing({ id }: { id: string }) {
  const { data, error, reload } = useApi<QStats>(id ? `/admin/questions/${id}` : null);
  const { data: mine } = useMyCourses();
  const { data: topics } = useApi<{ topics: { id: string; name: string }[] }>(data ? `/catalog/courses/${data.question.courseId}/topics` : null);
  const [crop, setCrop] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();

  if (!data) {
    return (
      <>
        <Header back={back} title={error ? "Question" : <Skeleton className="h-9 w-72" />} />
        <Page>{error ? <LoadError onRetry={reload} /> : <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]"><Skeleton className="h-[520px] w-full rounded-[20px]" /><Skeleton className="h-[520px] w-full rounded-[20px]" /></div>}</Page>
      </>
    );
  }

  const q = data.question;
  const code = mine?.courses.find((c) => c.id === q.courseId)?.code;
  const num = data.papers[0] ? data.papers[0].position + 1 : null;
  const title = `${code ?? "Question"}${num ? `, question ${num}` : ""}`;
  const top = [...data.optionStats].sort((a, b) => b.picks - a.picks)[0];
  const open = data.reports.filter((r) => r.status === "open");
  const hidden = q.autoHidden || q.status === "hidden";
  const live = q.status === "approved" && !hidden;

  async function act(name: string, fn: () => Promise<unknown>, done?: string) {
    setBusy(name);
    setErr(null);
    try {
      await fn();
      reload();
      if (done) toast.show(done);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Header back={back} title={title} sub={data.papers.length ? data.papers.map((p) => p.session).join(", ") : "Not in a published paper yet"}>
        {hidden ? (
          <Button kind="secondary" size="md" className="h-12" loading={busy === "hide"} working="Showing" onClick={() => act("hide", () => api(`/admin/questions/${id}`, { method: "PATCH", body: { hide: false, resolveReports: true } }), "Students can see it again")}>Unhide</Button>
        ) : (
          <Button kind="secondary" size="md" className="h-12" loading={busy === "hide"} working="Hiding" onClick={() => act("hide", () => api(`/admin/questions/${id}`, { method: "PATCH", body: { hide: true } }), "Hidden from students")}>Hide</Button>
        )}
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr] lg:gap-6">
          <div className="flex min-w-0 flex-col gap-4">
            {data.keyWarning && top && (
              <Banner tone="warn" icon="report" title="The key may be wrong">
                {top.pct}% of {data.attempts.toLocaleString()} students pick {top.letter}. The key says {q.correctOption != null ? LETTERS[q.correctOption] : "nothing"}.
              </Banner>
            )}
            {q.autoHidden && <Banner tone="bad" icon="eyeOff" title="Hidden after 3 reports">Fix it and save, or dismiss the reports.</Banner>}
            <Panel className="p-5 lg:p-6">
              <QuestionEditor
                key={q.id}
                q={q}
                topics={topics?.topics ?? []}
                keyTone="sky"
                approveLabel={live ? "Save and keep live" : "Verify and approve"}
                note="Changing the answer re-marks every past test and tells students whose scores moved."
                onCrop={() => setCrop(true)}
                onSaved={() => {
                  toast.show("Saved", "If you changed the answer, past tests were re-marked.");
                  reload();
                }}
              />
            </Panel>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <Stats cols={2}>
              <Stat label="Answered" value={data.attempts.toLocaleString()} />
              <Stat label="Right" value={data.correctPct == null ? "–" : `${data.correctPct}%`} />
            </Stats>
            <Panel title="What students pick">
              {data.attempts === 0 ? (
                <p className="text-[15px] text-ink2">No one has answered it yet.</p>
              ) : (
                <ul className="flex flex-col gap-4">
                  {data.optionStats.map((o) => (
                    <li key={o.letter} className="flex flex-col gap-2">
                      <div className="flex justify-between gap-3 text-[15px]">
                        <span>{o.letter}, <MathText text={o.text} />{o.isKey ? ", the key" : ""}</span>
                        <strong className="tabular">{o.pct}%</strong>
                      </div>
                      <Bar pct={o.pct} height={6} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title={open.length ? `Reports, ${open.length}` : "Reports"}>
              {data.reports.length ? (
                <ul className="flex flex-col">
                  {data.reports.map((r) => (
                    <li key={r.id} className={`flex flex-col gap-0.5 border-b border-line py-3 first:pt-0 last:border-b-0 ${r.status === "open" ? "" : "opacity-60"}`}>
                      <strong className="text-[15px]">{reportReason(r.reason)}{r.status === "open" ? "" : ", dealt with"}</strong>
                      <span className="text-[13px] text-ink2">{r.note ? `"${r.note}"` : "No note"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[15px] text-ink2">No reports.</p>
              )}
              {open.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <Button kind="secondary" size="md" loading={busy === "dismiss"} working="Dismissing" onClick={() => act("dismiss", () => api(`/admin/questions/${id}/reports/dismiss`, { method: "POST" }), "Reports dismissed")}>Dismiss reports</Button>
                  <Button kind="secondary" size="md" loading={busy === "fixed"} working="Saving" onClick={() => act("fixed", () => api(`/admin/questions/${id}`, { method: "PATCH", body: { resolveReports: true } }), "Marked as fixed")}>Mark as fixed</Button>
                </div>
              )}
            </Panel>
          </div>
        </div>
      </Page>
      {crop && (
        <CropModal
          src={null}
          onClose={() => setCrop(false)}
          onSave={async (blob, alt) => {
            const fd = new FormData();
            fd.append("file", blob, "figure.png");
            fd.append("alt", alt);
            await api(`/admin/questions/${id}/image`, { method: "POST", body: fd });
            reload();
          }}
        />
      )}
      {toast.node}
    </>
  );
}

/** K14b: a question typed by hand. It lands as a draft; the answer is picked after saving. */
function NewQuestion({ initialCourse }: { initialCourse: string }) {
  const router = useRouter();
  const { data: mine, error: mineErr, reload } = useMyCourses();
  const [picked, setCourse] = useState(initialCourse);
  const courseId = picked || mine?.courses[0]?.id || "";
  const { data: topics } = useApi<{ topics: { id: string; name: string }[] }>(courseId ? `/catalog/courses/${courseId}/topics` : null);
  const [topicId, setTopicId] = useState("");
  const [text, setText] = useState("");
  const [options, setOptions] = useState(["", "", "", ""]);
  const [explanation, setExplanation] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const filled = options.filter((o) => o.trim()).length;
  const ready = !!courseId && !!text.trim() && filled >= 2;

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ question: { id: string } }>("/admin/questions", {
        method: "POST",
        body: { courseId, text: text.trim(), options: options.map((o) => o.trim()).filter(Boolean), topicId: topicId || null, explanation: explanation.trim() || null },
      });
      router.replace(`/admin/bank/question?id=${r.question.id}`);
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  return (
    <>
      <Header back={back} title="Add a question">
        <Button size="md" className="h-12" disabled={!ready} loading={busy} working="Saving" onClick={save}>Save as draft</Button>
      </Header>
      <Page>
        {mineErr && !mine ? (
          <LoadError onRetry={reload} />
        ) : (
          <form className="grid max-w-[820px] gap-x-3 gap-y-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (ready) save(); }}>
            <Field label="Course">
              <Select value={courseId} onChange={(e) => { setCourse(e.target.value); setTopicId(""); }}>
                {!mine && <option value="">Loading</option>}
                {mine?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </Select>
            </Field>
            <Field label="Topic">
              <Select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                <option value="">No topic yet</option>
                {topics?.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </Field>
            <Field label="Question" className="sm:col-span-2">
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type the question. Use ^ for powers." className={inputCls} autoFocus />
            </Field>
            {options.map((o, i) => (
              <Field key={i} label={`Option ${LETTERS[i]}`}>
                <input value={o} onChange={(e) => setOptions(options.map((x, n) => (n === i ? e.target.value : x)))} className={inputCls} />
              </Field>
            ))}
            {options.length < 5 && (
              <button type="button" className="h-11 self-end text-left text-[14px] font-bold text-ink sm:col-span-2" onClick={() => setOptions([...options, ""])}>Add option E</button>
            )}
            <Field label="Explanation" className="sm:col-span-2" hint="Pick the right answer after you save. It stays a draft until someone verifies it.">
              <input value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Three to six short sentences" className={inputCls} />
            </Field>
            {err && <span className="text-[14px] font-semibold text-bad-text sm:col-span-2" role="alert">{err}</span>}
          </form>
        )}
      </Page>
    </>
  );
}
