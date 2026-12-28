"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, type ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Cell, ErrorLine, Field, Header, LoadError, Page, Panel, Row, Select, Stat, Stats, Table, TableSkeleton, areaCls, dayMonth, inputCls } from "@/components/admin/kit";
import { Note } from "@/components/admin/uploads-bits";
import { Button } from "@/components/ui/button";
import { Banner, Dialog, Skeleton, Tag, useToast } from "@/components/ui/kit";
import { MathText } from "@/components/ui/math-text";
import { QUIZ_MAX_MINUTES } from "@/shared/game";

type QuizDetail = {
  quiz: {
    id: string;
    courseId: string;
    title: string;
    instructions: string | null;
    topicIds: string[];
    questionIds: string[];
    timeLimitMin: number;
    negativeMark: number;
    status: "draft" | "live" | "closed";
    closesAt: string | null;
    publishedAt: string | null;
    createdAt: string;
  };
  course: { id: string; code: string; title: string };
  topics: { id: string; name: string }[];
  questions: {
    id: string;
    number: number;
    text: string;
    options: string[];
    correctOption: number | null;
    explanation: string | null;
    imageUrl: string | null;
    topicName: string | null;
    difficulty: string;
    live: boolean;
    answered: number;
    correctPct: number | null;
  }[];
  stats: { sittings: number; students: number; average: number | null; best: number | null; avgTimeSec: number | null };
};

export default function QuizViewPage() {
  return (
    <Suspense>
      <QuizView />
    </Suspense>
  );
}

/** datetime-local wants "YYYY-MM-DDTHH:mm" in local time. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function QuizView() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const router = useRouter();
  const { data, reload, error } = useApi<QuizDetail>(id ? `/admin/quizzes/${id}` : null);
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [justPublished] = useState(params.get("published") === "1");

  async function run(key: string, fn: () => Promise<unknown>, done?: string) {
    setBusy(key);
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

  const back = { href: "/admin/quizzes", label: "Quizzes" };
  if (!data) {
    return (
      <>
        <Header back={back} title={error ? "Quiz" : <Skeleton className="h-9 w-64" />} />
        <Page>{error ? <LoadError onRetry={reload} /> : <><div className="grid grid-cols-3 gap-3"><Skeleton className="h-28 rounded-[20px]" /><Skeleton className="h-28 rounded-[20px]" /><Skeleton className="h-28 rounded-[20px]" /></div><TableSkeleton /></>}</Page>
      </>
    );
  }

  const { quiz, course, stats, questions, topics } = data;
  const locked = stats.sittings > 0; // questions are fixed once anyone has finished it
  const patch = (body: Record<string, unknown>, done: string) => run("patch", () => api(`/admin/quizzes/${quiz.id}`, { method: "PATCH", body }), done);

  return (
    <>
      <Header back={back} title={quiz.title} sub={`${course.code}, ${questions.length} questions, ${quiz.timeLimitMin} minutes`}>
        {quiz.status === "draft" && <Button size="md" className="h-12" loading={busy === "patch"} working="Publishing" disabled={!!busy} onClick={() => patch({ status: "live" }, "Published. Students have been told.")}>Publish</Button>}
        {quiz.status === "live" && <Button kind="secondary" size="md" className="h-12" loading={busy === "patch"} working="Closing" disabled={!!busy} onClick={() => patch({ status: "closed" }, "Closed. Students can still see their results.")}>Close quiz</Button>}
        {quiz.status === "closed" && <Button kind="secondary" size="md" className="h-12" loading={busy === "patch"} working="Reopening" disabled={!!busy} onClick={() => patch({ status: "live" }, "Reopened")}>Reopen</Button>}
      </Header>

      <Page>
        {justPublished && quiz.status === "live" && !stats.sittings && <Banner tone="ok" icon="check" title="Published">{course.code} students can see it now and were sent a notification.</Banner>}
        {quiz.status === "draft" && <Banner tone="info" icon="info">Only admins can see this draft.</Banner>}
        {err && <ErrorLine>{err}</ErrorLine>}

        <Stats cols={3}>
          <Stat label="Students" value={stats.students.toLocaleString()} />
          <Stat label="Average" value={stats.average != null ? `${stats.average}%` : "–"} />
          <Stat label="Times sat" value={stats.sittings.toLocaleString()} />
        </Stats>

        {locked ? (
          <Note glyph="flag">Students have sat this quiz, so its questions and marking are fixed. You can close it but not delete it.</Note>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[15px] text-ink2">Drawn at random. Swap any you don&apos;t want, or draw a new set.</p>
            <Button kind="secondary" size="md" loading={busy === "redraw"} working="Drawing" disabled={!!busy} onClick={() => run("redraw", () => api(`/admin/quizzes/${quiz.id}/redraw`, { method: "POST" }), "New set drawn")}>Draw a new set</Button>
          </div>
        )}

        <Table cols={[{ label: "Question" }, { label: "Topic" }, { label: "Right", align: "right" }, ...(locked ? [] : [{ label: <span className="sr-only">Swap</span> }])]} minWidth={640}>
          {questions.map((q) => (
            <Row key={q.id} href={`/admin/bank/question?id=${q.id}`}>
              <Cell strong className="max-w-[560px]">
                <span className="line-clamp-2"><MathText text={q.text} /></span>
                {!q.live && <span className="mt-1 block"><Tag tone="bad">Hidden from students</Tag></span>}
              </Cell>
              <Cell>{q.topicName ?? "–"}</Cell>
              <Cell align="right">{q.correctPct != null ? `${q.correctPct}%` : "–"}</Cell>
              {!locked && (
                <Cell align="right">
                  <Button
                    kind="quiet"
                    size="sm"
                    loading={busy === `swap-${q.id}`}
                    working="Swapping"
                    disabled={!!busy}
                    aria-label={`Swap question ${q.number}`}
                    onClick={(e) => { e.stopPropagation(); run(`swap-${q.id}`, () => api(`/admin/quizzes/${quiz.id}/swap`, { method: "POST", body: { questionId: q.id } }), `Question ${q.number} swapped`); }}
                  >
                    Swap
                  </Button>
                </Cell>
              )}
            </Row>
          ))}
        </Table>

        <Panel title="Details" action={!editing ? <Button kind="quiet" size="sm" icon="edit" onClick={() => setEditing(true)}>Edit</Button> : undefined} className="max-w-[640px]">
          {editing ? (
            <EditDetails
              quiz={quiz}
              locked={locked}
              busy={busy === "patch"}
              onCancel={() => setEditing(false)}
              onSave={async (body) => {
                await patch(body, "Saved");
                setEditing(false);
              }}
            />
          ) : (
            <dl className="flex flex-col gap-4 text-[15px]">
              <Detail k="Topics">{topics.length ? topics.map((t) => t.name).join(", ") : "All topics"}</Detail>
              <Detail k="Wrong answer">{quiz.negativeMark ? `Lose ${quiz.negativeMark}` : "No penalty"}</Detail>
              <Detail k="Closes">{quiz.closesAt ? dayMonth(quiz.closesAt) : "Stays open until you close it"}</Detail>
              {quiz.instructions && <Detail k="Note to students"><span className="whitespace-pre-line">{quiz.instructions}</span></Detail>}
              {stats.best != null && <Detail k="Best score">{stats.best}%</Detail>}
            </dl>
          )}
        </Panel>
        {!locked && (
          <Button kind="dangerGhost" size="md" icon="trash" className="self-start" onClick={() => setConfirmDelete(true)}>Delete this quiz</Button>
        )}
      </Page>

      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} label="Delete quiz">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Delete {quiz.title}?</h2>
        <p className="text-[15px] leading-relaxed text-ink2">The questions stay in the bank. Students who haven&apos;t finished it lose their sitting.</p>
        <div className="flex gap-2">
          <Button
            kind="danger"
            size="md"
            loading={busy === "delete"}
            working="Deleting"
            onClick={() => run("delete", async () => {
              await api(`/admin/quizzes/${quiz.id}`, { method: "DELETE" });
              router.replace("/admin/quizzes");
            })}
          >
            Delete
          </Button>
          <Button kind="quiet" size="md" onClick={() => setConfirmDelete(false)}>Keep it</Button>
        </div>
      </Dialog>
      {toast.node}
    </>
  );
}

function Detail({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[13px] font-bold text-ink2">{k}</dt>
      <dd className="leading-relaxed">{children}</dd>
    </div>
  );
}

function EditDetails({ quiz, locked, busy, onSave, onCancel }: { quiz: QuizDetail["quiz"]; locked: boolean; busy: boolean; onSave: (b: Record<string, unknown>) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(quiz.title);
  const [minutes, setMinutes] = useState(quiz.timeLimitMin);
  const [closes, setCloses] = useState(toLocalInput(quiz.closesAt));
  const [note, setNote] = useState(quiz.instructions ?? "");
  const [negative, setNegative] = useState(quiz.negativeMark);
  return (
    <div className="flex flex-col gap-4">
      <Field label="Title"><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className={inputCls} /></Field>
      <Field label="Minutes"><input type="number" min={1} max={QUIZ_MAX_MINUTES} value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 1)} className={inputCls} /></Field>
      <Field label="Wrong answer" hint={locked ? "Fixed once students have sat it." : undefined}>
        <Select value={negative} disabled={locked} onChange={(e) => setNegative(Number(e.target.value))}>
          <option value={0}>No penalty</option>
          <option value={0.25}>Lose 0.25</option>
          <option value={0.5}>Lose 0.5</option>
        </Select>
      </Field>
      <Field label="Closes on" hint="Leave empty to keep it open."><input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} className={inputCls} /></Field>
      <Field label="Note to students"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} className={areaCls} /></Field>
      <div className="flex gap-3">
        <Button
          size="md"
          loading={busy}
          working="Saving"
          disabled={title.trim().length < 3}
          onClick={() => onSave({ title: title.trim(), timeLimitMin: minutes, closesAt: closes ? new Date(closes).toISOString() : null, instructions: note.trim() || null, ...(locked ? {} : { negativeMark: negative }) })}
        >
          Save
        </Button>
        <Button kind="quiet" size="md" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
