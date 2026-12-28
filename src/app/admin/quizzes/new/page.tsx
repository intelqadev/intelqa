"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, type ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Field, Header, Page, Panel, Select, inputCls, useMyCourses } from "@/components/admin/kit";
import { Note } from "@/components/admin/uploads-bits";
import { Button } from "@/components/ui/button";
import { Banner, Skeleton } from "@/components/ui/kit";
import { Check } from "@/components/ui/form";
import { QUIZ_MAX_MINUTES, QUIZ_MAX_QUESTIONS, QUIZ_MIN_QUESTIONS } from "@/shared/game";

type Pool = { topics: { id: string; name: string; available: number }[]; untagged: number; total: number };

export default function NewQuizPage() {
  return (
    <Suspense>
      <NewQuiz />
    </Suspense>
  );
}

/**
 * The admin sets the rules (course, topics, size, time); the questions are drawn at random,
 * spread across the topics. The next screen shows the draw so a bad question can be swapped.
 */
function NewQuiz() {
  const router = useRouter();
  const { data: mine } = useMyCourses();
  const [pickedCourse, setCourseId] = useState(useSearchParams().get("course") ?? "");
  const courseId = pickedCourse || mine?.courses[0]?.id || "";
  const { data: pool, error: poolErr, reload: reloadPool } = useApi<Pool>(courseId ? `/admin/quizzes/pool?course=${courseId}` : null);
  const course = mine?.courses.find((c) => c.id === courseId);

  const [title, setTitle] = useState("");
  const [count, setCount] = useState(20);
  const [minutes, setMinutes] = useState<number | null>(null); // null = follow the size
  const [picked, setPicked] = useState<string[]>([]); // empty = all topics
  const [negative, setNegative] = useState(0);
  const [closes, setCloses] = useState("");
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState<"draft" | "live" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const time = minutes ?? count; // a minute a question unless the admin sets it
  const topics = pool?.topics ?? [];
  const available = !pool ? 0 : picked.length ? topics.filter((t) => picked.includes(t.id)).reduce((s, t) => s + t.available, 0) : pool.total;
  const chosen = picked.length ? topics.filter((t) => picked.includes(t.id) && t.available) : topics.filter((t) => t.available);
  const short = !!pool && available < count;
  const fallbackTitle = course ? `${course.code} quiz` : "Quiz";

  const missing = [!courseId && "a course", short && "enough questions", !(time >= 1 && time <= QUIZ_MAX_MINUTES) && "a time limit"].filter(Boolean) as string[];

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  async function create(publish: boolean) {
    setBusy(publish ? "live" : "draft");
    setErr(null);
    try {
      const r = await api<{ id: string }>("/admin/quizzes", {
        method: "POST",
        body: {
          courseId,
          title: title.trim() || fallbackTitle,
          questionCount: count,
          timeLimitMin: time,
          topicIds: picked,
          negativeMark: negative,
          closesAt: closes ? new Date(`${closes}T23:59`).toISOString() : null,
          instructions: instructions.trim() || null,
          publish,
        },
      });
      router.push(`/admin/quizzes/view?id=${r.id}${publish ? "&published=1" : ""}`);
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(null);
    }
  }

  const names = chosen.map((t) => t.name);
  const spread = !courseId
    ? "Choose a course first."
    : !picked.length
      ? `${count} questions from every topic in ${course?.code ?? "the course"}. Everyone gets the same set.`
      : `${count} questions, taking turns between ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "the topics you pick"}. Everyone gets the same set.`;

  return (
    <>
      <Header back={{ href: "/admin/quizzes", label: "Quizzes" }} title="New quiz" />
      <Page>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-6">
          <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-4">
            <Field label="Course">
              <Select value={courseId} onChange={(e) => { setCourseId(e.target.value); setPicked([]); }}>
                {!mine && <option value="">Loading</option>}
                {mine?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </Select>
            </Field>
            <Field label="Title" hint={`${title.length} of 80 characters`}>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={fallbackTitle} maxLength={80} className={inputCls} />
            </Field>
            <Field label="Questions" hint={`${QUIZ_MIN_QUESTIONS} to ${QUIZ_MAX_QUESTIONS}`}>
              <input
                type="number"
                inputMode="numeric"
                min={QUIZ_MIN_QUESTIONS}
                max={QUIZ_MAX_QUESTIONS}
                value={count}
                onChange={(e) => setCount(Math.max(QUIZ_MIN_QUESTIONS, Math.min(QUIZ_MAX_QUESTIONS, Number(e.target.value) || QUIZ_MIN_QUESTIONS)))}
                className={inputCls}
              />
            </Field>
            <Field label="Minutes" hint={`1 to ${QUIZ_MAX_MINUTES}`}>
              <input type="number" inputMode="numeric" min={1} max={QUIZ_MAX_MINUTES} value={time} onChange={(e) => setMinutes(Number(e.target.value) || 1)} className={inputCls} />
            </Field>

            <Panel title="Topics" className="col-span-2">
              {!courseId ? (
                <p className="text-[15px] text-ink2">Choose a course first.</p>
              ) : poolErr && !pool ? (
                <Banner tone="bad" icon="report" action={<Button kind="secondary" size="sm" onClick={reloadPool}>Try again</Button>}>The topics did not load.</Banner>
              ) : !pool ? (
                <div className="flex flex-col gap-3"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
              ) : !topics.length ? (
                <p className="text-[15px] text-ink2">{pool.total ? `${pool.total} checked questions, none tagged by topic yet. They are all used.` : "No checked questions yet. Publish a paper for this course first."}</p>
              ) : (
                <div className="flex flex-col">
                  {topics.map((t) => (
                    <div key={t.id} className={`border-b border-line last:border-b-0 ${t.available ? "" : "opacity-50"}`}>
                      <Check title={t.name} sub={`${t.available} checked question${t.available === 1 ? "" : "s"}`} on={picked.includes(t.id)} locked={false} onChange={() => t.available && toggle(t.id)} />
                    </div>
                  ))}
                  <p className="pt-3 text-[14px] text-ink3">Pick none to use every topic.{pool.untagged ? ` ${pool.untagged} more have no topic yet; they are used only then.` : ""}</p>
                </div>
              )}
            </Panel>

            <Field label="Wrong answer">
              <Select value={negative} onChange={(e) => setNegative(Number(e.target.value))}>
                <option value={0}>No penalty</option><option value={0.25}>Lose 0.25</option><option value={0.5}>Lose 0.5</option>
              </Select>
            </Field>
            <Field label="Closes on">
              <input type="date" value={closes} onChange={(e) => setCloses(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Note to students" className="col-span-2">
              <input value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={500} placeholder="Optional" className={inputCls} />
            </Field>
          </div>

          <aside className="flex flex-col gap-3 lg:sticky lg:top-4">
            <Panel title="What you will get">
              <p className="text-[17px] leading-snug text-ink">{spread}</p>
              <Note glyph="bell">Students are told as soon as you publish.</Note>
            </Panel>
            {short && (
              <Banner tone="bad" icon="report">
                {available ? `Only ${available} checked question${available === 1 ? "" : "s"} to draw from. Ask for fewer${picked.length ? " or pick more topics" : ""}.` : "No checked questions here yet. Publish a paper for this course first."}
              </Banner>
            )}
            {err && <Banner tone="bad" icon="report">{err}</Banner>}
            <Button full loading={busy === "live"} working="Making" disabled={!!missing.length || !!busy} onClick={() => create(true)}>Make and publish</Button>
            <Button full kind="secondary" loading={busy === "draft"} working="Making" disabled={!!missing.length || !!busy} onClick={() => create(false)}>Make a draft first</Button>
            {missing.length > 0 && <p className="text-[14px] text-ink2">Still needs {missing.join(", ")}.</p>}
          </aside>
        </div>
      </Page>
    </>
  );
}
