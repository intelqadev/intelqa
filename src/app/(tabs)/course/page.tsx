"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, type ReactNode } from "react";
import { ApiError } from "@/lib/api";
import { askForPremium, isPremiumError } from "@/lib/premium";
import { PremiumTag } from "@/components/premium";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { useDownloads } from "@/lib/use-downloads";
import { QuizCard } from "@/components/quiz-card";
import { downloadCourse, startOffline, startOnline, type DownloadProgress, type StartBody } from "@/lib/start";
import type { CardCourse, CoursePage, Home, StudentQuiz } from "@/lib/types";
import { Banner, Bar, Skeleton, Tag } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { CourseTile } from "@/components/ui/form";
import { Icon, Spinner, type Glyph } from "@/components/ui/icon";
import { BackBar, IconTile, ListRow, QuietButton, SectionHead, StatBox, StatePage, courseName, ordinal, plural, type MeMore } from "@/components/practice/ui";
import { DrillModal, NoNetworkModal, PhoneFullModal, SavingModal, kb, type DrillFilter } from "@/components/practice/course-sheets";
import { MIN_RANKED_ATTEMPTS } from "@/shared/game";

export default function CoursePageRoute() {
  return (
    <Suspense>
      <Course />
    </Suspense>
  );
}

type Paper = CoursePage["papers"][number];
type DlResult = { kind: "done"; bytes: number } | { kind: "cancelled"; saved: number; total: number } | { kind: "failed"; message: string } | { kind: "full"; saved: number; total: number };

const examWord = (t: string) => (t === "post_utme" ? "Post-UTME" : t === "test" ? "CA" : "exam");

function Course() {
  const sp = useSearchParams();
  const id = sp.get("id") ?? "";
  const view = sp.get("view");
  const router = useRouter();
  const online = useOnline();
  const downloads = useDownloads();
  const { me } = useAuth();
  const more = me as MeMore | null;
  const path = more?.path ?? "university";
  const { data, loading, reload } = useApi<CoursePage>(id ? `/catalog/courses/${id}` : null);
  const bundle = downloads.courses?.find((c) => c.courseId === id);
  const { data: tests } = useApi<{ quizzes: StudentQuiz[] }>(id && online ? `/quizzes?course=${id}` : null);
  const { data: flash } = useApi<{ locked: boolean; courses: CardCourse[] }>(id && online ? "/cards" : null);
  // The saved home screen knows the course's code and roughly how big its download is.
  const { data: home } = useApi<Home>(id ? "/me/home" : null);
  const homeCourse = home?.courses.find((c) => c.id === id);
  const meCourse = me?.courses.find((c) => c.id === id);
  const cards = flash?.courses.find((c) => c.id === id);
  const free = me?.premium?.full === false;

  const [drillOpen, setDrillOpen] = useState(sp.get("drill") === "1");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [dlResult, setDlResult] = useState<DlResult | null>(null);
  const [noNet, setNoNet] = useState(false);
  const [notSavedClosed, setNotSavedClosed] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const code = data?.course.code ?? homeCourse?.code ?? meCourse?.code ?? "";
  const title = data?.course.title ?? homeCourse?.title ?? meCourse?.title ?? "";
  const name = code ? courseName({ code, title }, path) : "This course";

  /** One paper at a time, saved as each lands. Stopping keeps the papers already saved. */
  async function startDownload() {
    if (!online) return setNoNet(true);
    const ac = new AbortController();
    abortRef.current = ac;
    setDlResult(null);
    setProgress({ papers: [], current: 0, loaded: 0, size: null, received: 0, pct: 0 });
    let last: DownloadProgress | null = null;
    try {
      const b = await downloadCourse(id, { signal: ac.signal, onProgress: (p) => { last = p; setProgress(p); } });
      setDlResult({ kind: "done", bytes: b.bytes });
    } catch (e) {
      const p = last as DownloadProgress | null;
      const saved = p?.papers.filter((x) => x.status === "done").length ?? 0;
      const total = p?.papers.length ?? 0;
      const raw = `${(e as Error).name} ${(e as Error).message} ${String((e as { inner?: unknown }).inner ?? "")}`;
      if (isPremiumError(e)) askForPremium((e as ApiError).message);
      else if ((e as Error).name === "AbortError") setDlResult({ kind: "cancelled", saved, total });
      else if (/quota/i.test(raw)) setDlResult({ kind: "full", saved, total });
      else setDlResult({ kind: "failed", message: `${(e as Error).message}${saved ? ` ${plural(saved, "paper")} ${saved === 1 ? "is" : "are"} saved.` : ""}` });
    } finally {
      abortRef.current = null;
      setProgress(null);
      downloads.reload();
    }
  }

  async function go(body: StartBody, offline?: Parameters<typeof startOffline>[1]) {
    setBusy(true);
    setErr(null);
    try {
      router.push(!online && bundle && offline ? await startOffline(bundle, offline) : await startOnline(body));
    } catch (e) {
      if (!isPremiumError(e)) setErr((e as ApiError).message);
      setBusy(false);
    }
  }
  const startDrill = (size: 10 | 20, filter: DrillFilter) => go({ mode: "drill", courseId: id, size, filter }, { mode: "drill", size });

  if (!data && loading) return <CourseSkeleton code={code} title={title} />;
  if (!data) {
    // Offline and not saved: D14. Otherwise D2 error.
    const unsaved = !online && !bundle;
    return (
      <div className="px-6 lg:px-0">
        <StatePage
          head={<BackBar />}
          glyph={unsaved ? "offline" : "alert"}
          title={unsaved ? `${name} is not on this phone` : "This page did not load"}
          actions={
            unsaved ? (
              <ButtonLink href="/practise" full className="lg:w-auto lg:flex-none">Practise saved papers</ButtonLink>
            ) : (
              <>
                <Button full className="lg:w-auto lg:flex-none" onClick={reload}>Try again</Button>
                {downloads.courses?.length ? <QuietButton href="/practise">Practise saved papers</QuietButton> : null}
              </>
            )
          }
        >
          {unsaved ? "You need data to open it." : "Your scores are safe. Check your connection and try again."}
        </StatePage>
        {unsaved && !notSavedClosed && <NoNetworkModal courseId={id} name={name} bytes={homeCourse?.offlineBytes ?? null} onClose={() => setNotSavedClosed(true)} />}
      </div>
    );
  }

  const { course, papers } = data;
  const tile = <CourseTile code={course.code} size={72} tone={path === "professional" ? "bg-raised" : undefined} />;
  const header = (download: boolean) => (
    <>
      <BackBar
        href="/practise"
        right={download && papers.length > 0 ? <DownloadButton progress={!!progress} complete={!!bundle && papers.every((p) => bundle.data.papers.some((x) => x.paper.id === p.id))} onClick={startDownload} /> : undefined}
      />
      <div className="flex items-center gap-4 pb-5">
        {tile}
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="font-display text-[36px] leading-[1.05]">{name}</h1>
          <span className="text-[15px] text-ink3">
            {path === "professional" ? [course.title, [me?.institution?.shortCode, more?.stage].filter(Boolean).join(" ")].filter(Boolean).join(", ") : course.title}
          </span>
        </div>
      </div>
    </>
  );

  // D3: added, but nothing published yet.
  if (!papers.length && !data.quizzes && !data.questions) {
    return (
      <div className="flex flex-1 flex-col px-6 lg:max-w-[720px] lg:px-0">
        {header(false)}
        <div className="flex flex-1 flex-col justify-center gap-3 pb-20 lg:flex-none lg:pt-10">
          <h2 className="font-display text-[34px] leading-tight">Nothing here yet</h2>
          <p className="text-[17px] leading-relaxed text-ink2">Our course reps are typing up the papers and checking the answers. We will tell you when the first one is ready.</p>
        </div>
      </div>
    );
  }

  const paperParam = sp.get("paper");
  if (view === "exam") {
    const paper = papers.find((p) => p.id === paperParam) ?? papers[0];
    if (paper) return <ExamStart paper={paper} name={name} path={path} busy={busy} err={err} offline={!online} onStart={() => go({ mode: "exam", paperId: paper.id }, { mode: "exam", paperId: paper.id })} />;
  }
  if (view === "topics") return <Topics data={data} busy={busy} err={err} onStart={(topicId) => go({ mode: "topic", topicId }, { mode: "topic", topicId })} />;
  if (view === "retry") {
    return (
      <div className="px-6 lg:max-w-[720px] lg:px-0">
        <StatePage
          head={<><BackBar href={`/course?id=${id}`} /><h1 className="font-display text-[36px]">Retry mistakes</h1></>}
          glyph="refresh"
          tone="sky"
          title="Nothing to retry"
          actions={<Button full className="lg:w-auto lg:flex-none" onClick={() => setDrillOpen(true)}>Start a quick drill</Button>}
        >
          You have fixed every question you got wrong. New ones show up here after your next test.
        </StatePage>
        <DrillModal open={drillOpen} onClose={() => setDrillOpen(false)} busy={busy} offline={!online} onStart={startDrill} />
      </div>
    );
  }

  const liveTests = tests?.quizzes.filter((q) => q.status === "live") ?? [];
  const closedTests = tests?.quizzes.filter((q) => q.status === "closed") ?? [];
  const ranked = data.rank && data.rankedAttempts >= MIN_RANKED_ATTEMPTS;
  const left = Math.max(1, MIN_RANKED_ATTEMPTS - data.rankedAttempts);
  const scoreWord = path === "professional" ? "paper score" : "course score";
  const stats = (
    <div className="flex gap-2.5">
      <StatBox value={data.courseScore != null && data.rankedAttempts >= MIN_RANKED_ATTEMPTS ? Math.round(data.courseScore) : "–"} label={scoreWord} />
      <StatBox value={ranked ? ordinal(data.rank!.rank) : "–"} label={ranked ? `of ${data.rank!.total.toLocaleString()}` : `${plural(left, `more ${path === "professional" ? "mock" : "test"}`)} to rank`} />
    </div>
  );

  const banners = (
    <>
      {!online && <Banner icon="offline" title="No network">{bundle ? "This course is saved, so exams and drills work. Results send later." : "This course is not saved on this phone."}</Banner>}
      {dlResult?.kind === "done" && <Banner tone="ok" icon="check">Saved for offline, {kb(dlResult.bytes)}.</Banner>}
      {dlResult?.kind === "cancelled" && <Banner icon="info">Stopped. {dlResult.saved ? `${dlResult.saved} of ${dlResult.total} papers are saved on this phone.` : "Nothing was saved."}</Banner>}
      {dlResult?.kind === "failed" && <Banner tone="bad" icon="alert" title="Saving stopped" action={online ? <button type="button" className="font-bold" onClick={startDownload}>Retry</button> : undefined}>{dlResult.message}</Banner>}
      {err && <Banner tone="bad" icon="alert">{err}</Banner>}
    </>
  );

  const modals = (
    <>
      <DrillModal open={drillOpen} onClose={() => setDrillOpen(false)} busy={busy} offline={!online} onStart={startDrill} />
      {progress && <SavingModal name={name} progress={progress} totalBytes={homeCourse?.offlineBytes ?? null} onStop={() => abortRef.current?.abort()} />}
      {noNet && <NoNetworkModal courseId={id} name={name} bytes={homeCourse?.offlineBytes ?? null} onClose={() => setNoNet(false)} />}
      {dlResult?.kind === "full" && (
        <PhoneFullModal
          saved={dlResult.saved}
          total={dlResult.total}
          need={homeCourse?.offlineBytes && dlResult.total ? Math.round((homeCourse.offlineBytes * (dlResult.total - dlResult.saved)) / dlResult.total) : null}
          onRetry={() => { setDlResult(null); startDownload(); }}
          onClose={() => setDlResult(null)}
        />
      )}
      {!online && !bundle && papers.length > 0 && !notSavedClosed && <NoNetworkModal courseId={id} name={name} bytes={homeCourse?.offlineBytes ?? null} onClose={() => setNotSavedClosed(true)} />}
    </>
  );

  const quizzes = liveTests.length > 0 && (
    <section className="flex flex-col">
      <SectionHead title="Quizzes" />
      <div className="divide-y divide-line">
        {liveTests.map((q) => <QuizCard key={q.id} q={q} sub={q.openAttemptId ? "Started, tap to finish" : q.best != null ? `Best ${q.best}%` : `${q.questions} questions, ${q.timeLimitMin} min`} />)}
      </div>
    </section>
  );

  const paperRow = (p: Paper) => {
    const line = path === "professional" ? (p.best != null ? `Best ${p.best}%` : "Not tried") : `${p.questions} questions, ${p.timeLimitMin} min, ${p.best != null ? `best ${p.best}%` : "not tried"}`;
    return (
      <ListRow
        key={p.id}
        href={`/course?id=${id}&view=exam&paper=${p.id}`}
        title={path === "professional" ? p.session : `${p.session} ${examWord(p.examType)}`}
        sub={line}
        right={!p.tried ? <Tag tone="sky">New</Tag> : undefined}
      />
    );
  };

  // D4: professional papers. A full mock, topics weakest first, then past diets.
  if (path === "professional") {
    const topics = [...data.topics].filter((t) => t.mastery != null).sort((a, b) => a.mastery! - b.mastery!);
    return (
      <div className="flex flex-col gap-5 px-6 pb-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12 lg:px-0">
        <div className="flex min-w-0 flex-col gap-5">
          <div>{header(true)}{stats}</div>
          {banners}
          <section className="flex flex-col lg:hidden">
            <SectionHead title="Full mock" />
            {papers[0] && <ListRow href={`/course?id=${id}&view=exam&paper=${papers[0].id}`} tile={<IconTile glyph="paper" tone="sky" />} title="Mock at real length" sub="Real paper timing and marking" chevron />}
          </section>
          {topics.length > 0 && (
            <section className="flex flex-col gap-4">
              <SectionHead title="Topics, weakest first" />
              {topics.map((t) => <TopicBar key={t.id} name={t.name} pct={t.mastery!} />)}
            </section>
          )}
          <div className="flex flex-col lg:hidden">{quizzes}</div>
          <section className="flex flex-col lg:hidden">
            <SectionHead title="Past diets" />
            <div className="divide-y divide-line">{papers.map(paperRow)}</div>
          </section>
        </div>
        <div className="hidden min-w-0 flex-col gap-4 lg:flex">
          <section className="flex flex-col">
            <SectionHead title="Full mock" />
            {papers[0] && <ListRow href={`/course?id=${id}&view=exam&paper=${papers[0].id}`} tile={<IconTile glyph="paper" tone="sky" />} title="Mock at real length" sub="Real paper timing and marking" chevron />}
          </section>
          {quizzes}
          <section className="flex flex-col">
            <SectionHead title="Past diets" />
            <div className="divide-y divide-line">{papers.map(paperRow)}</div>
          </section>
        </div>
        {modals}
      </div>
    );
  }

  const drillsLeft = me?.premium?.drillsLeft;
  const rankIcon = <Icon name="board" size={22} label="Counts for rank" />;
  const ways: { glyph: Glyph; title: string; sub: string; right?: ReactNode; onClick: () => void; disabled?: boolean }[] = [
    ...(papers.length
      ? [{ glyph: "paper" as const, title: "Exam simulation", sub: "Full paper, real clock, counts for rank", right: free ? <PremiumTag /> : rankIcon, onClick: () => router.push(`/course?id=${id}&view=exam&paper=${papers[0].id}`) }]
      : []),
    {
      glyph: "zap",
      title: "Quick drill",
      sub: "10 or 20 questions, counts for rank",
      right: free && drillsLeft != null ? <span className="text-[15px] font-normal text-ink2">{drillsLeft ? `${drillsLeft} left today` : "None left today"}</span> : rankIcon,
      onClick: () => setDrillOpen(true),
    },
    { glyph: "sliders", title: "Topic practice", sub: "One topic, answers as you go", right: free ? <PremiumTag /> : undefined, onClick: () => router.push(`/course?id=${id}&view=topics`) },
    {
      glyph: "refresh",
      title: "Retry mistakes",
      sub: data.mistakes ? `${plural(data.mistakes, "question")} to fix` : "Nothing to fix yet",
      right: free ? <PremiumTag /> : undefined,
      onClick: () => (data.mistakes ? go({ mode: "retry", courseId: id }) : router.push(`/course?id=${id}&view=retry`)),
      disabled: !online,
    },
    ...(cards
      ? [{ glyph: "cards" as const, title: "Flashcards", sub: cards.due ? `${cards.due} to review` : cards.fresh ? `${cards.fresh} new` : "Done for today", right: free ? <PremiumTag /> : undefined, onClick: () => router.push(`/study?course=${id}`) }]
      : []),
  ];

  const waysList = (
    <section className="flex flex-col">
      <SectionHead title="Ways to practise" />
      <div className="divide-y divide-line">
        {ways.map((w) => (
          <ListRow key={w.title} onClick={w.onClick} disabled={w.disabled || busy} tile={<IconTile glyph={w.glyph} />} title={w.title} sub={w.sub} right={w.right} />
        ))}
      </div>
    </section>
  );

  const pastPapers = papers.length > 0 && (
    <section className="flex flex-col">
      <SectionHead title="Past papers" />
      <div className="divide-y divide-line">{papers.map(paperRow)}</div>
    </section>
  );

  const closed = closedTests.length > 0 && (
    <section className="flex flex-col">
      <SectionHead title="Closed quizzes you sat" />
      <div className="divide-y divide-line">{closedTests.map((q) => <QuizCard key={q.id} q={q} />)}</div>
    </section>
  );

  // D2
  return (
    <div className="flex flex-col gap-5 px-6 pb-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12 lg:px-0">
      <div className="flex min-w-0 flex-col gap-5">
        <div>{header(true)}{stats}</div>
        {banners}
        <div className="lg:hidden">{quizzes}</div>
        {waysList}
        <div className="lg:hidden">{pastPapers}</div>
        <div className="lg:hidden">{closed}</div>
      </div>
      <div className="hidden min-w-0 flex-col gap-4 lg:flex">
        {quizzes}
        {pastPapers}
        {closed}
      </div>
      {modals}
    </div>
  );
}

function DownloadButton({ progress, complete, onClick }: { progress: boolean; complete: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={complete ? "Saved for offline. Save again to update" : "Save for offline"}
      disabled={progress}
      onClick={onClick}
      className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised"
    >
      {progress ? <Spinner size={22} /> : <Icon name={complete ? "check" : "download"} size={26} color={complete ? "var(--ok-text)" : "currentColor"} />}
    </button>
  );
}

function TopicBar({ name, pct, selected, onClick }: { name: string; pct: number | null; selected?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[18px]">{name}</span>
        <strong className="text-[17px] tabular">{pct == null ? "New" : `${Math.round(pct)}%`}</strong>
      </span>
      <Bar pct={pct ?? 0} height={10} color="var(--ink)" track="var(--raised2)" />
    </>
  );
  if (!onClick) return <div className="flex flex-col gap-2.5">{body}</div>;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`-mx-3 flex flex-col gap-2.5 rounded-[16px] px-3 py-3 text-left transition-colors duration-[120ms] ${selected ? "bg-sky-tint ring-2 ring-sky" : "hover:bg-raised"}`}
    >
      {body}
    </button>
  );
}

/** D5: the rules, stated once, so nothing during the exam surprises them. */
function ExamStart({ paper, name, path, onStart, busy, err, offline }: { paper: Paper; name: string; path: MeMore["path"]; onStart: () => void; busy: boolean; err: string | null; offline: boolean }) {
  const neg = paper.negativeMark > 0;
  const quarter = paper.negativeMark === 0.25;
  const rule = (glyph: Glyph, text: ReactNode) => (
    <li className="flex items-center gap-4 py-4"><Icon name={glyph} size={24} />{text}</li>
  );
  return (
    <div className="flex flex-1 flex-col px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
      <BackBar />
      <span className="text-[15px] font-bold">{path === "professional" ? "Full mock" : "Exam simulation"}</span>
      <h1 className="pt-3 pb-5 font-display text-[36px] leading-[1.05] lg:text-[38px]">{name}, {paper.session}</h1>
      <div className="flex gap-2.5">
        <StatBox value={paper.questions} label="questions" />
        <StatBox value={`${paper.timeLimitMin} min`} label="time limit" />
        <StatBox value={paper.optionCount} label="options" />
      </div>
      {neg && (
        <div className="pt-5">
          <Banner tone="warn" icon="report" title={`−${paper.negativeMark} for a wrong answer`}>
            Each wrong answer loses {quarter ? "a quarter mark" : `${paper.negativeMark} marks`}. Leaving it blank loses nothing.
          </Banner>
        </div>
      )}
      <ul className="flex flex-col divide-y divide-line pt-3 text-[18px] font-bold">
        {rule("bulb", "No answers until you submit")}
        {rule("stopwatch", "Submits itself when time ends")}
        {rule("download", <><span className="lg:hidden">Saved on this phone as you go</span><span className="hidden lg:inline">Saved on this computer as you go</span></>)}
        {rule("board", offline ? "Offline exams add XP but not rank" : "Counts for your rank when online")}
      </ul>
      {err && <div className="pt-3"><Banner tone="bad" icon="alert">{err}</Banner></div>}
      <div className="mt-auto pt-8 pb-6 lg:mt-0 lg:pb-0">
        <Button full loading={busy} working="Opening" className="lg:w-[220px] lg:flex-none" onClick={onStart}>Start exam</Button>
      </div>
    </div>
  );
}

/** D7: topics weakest first; the weakest is picked to start with. */
function Topics({ data, onStart, busy, err }: { data: CoursePage; onStart: (topicId: string) => void; busy: boolean; err: string | null }) {
  const sorted = [...data.topics].filter((t) => t.questions > 0).sort((a, b) => (a.mastery ?? 101) - (b.mastery ?? 101));
  const [pick, setPick] = useState<string | null>(sorted[0]?.id ?? null);
  const chosen = sorted.find((t) => t.id === pick);
  return (
    <div className="flex flex-1 flex-col px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
      <BackBar title="Topic practice" />
      <h1 className="font-display text-[38px] leading-tight">Pick a topic</h1>
      <p className="pt-1 pb-4 text-[17px] leading-snug text-ink3">Weakest first. No timer, and we explain each answer.</p>
      {sorted.length ? (
        <div className="flex flex-col gap-1" role="radiogroup" aria-label="Topics">
          {sorted.map((t) => <TopicBar key={t.id} name={t.name} pct={t.mastery} selected={t.id === pick} onClick={() => setPick(t.id)} />)}
        </div>
      ) : (
        <div className="flex flex-col gap-3 pt-8">
          <IconTile glyph="sliders" />
          <h2 className="font-display text-[28px]">No topics yet</h2>
          <p className="text-[17px] text-ink2">Questions in this course have not been sorted into topics yet. Try a quick drill.</p>
        </div>
      )}
      {err && <div className="pt-3"><Banner tone="bad" icon="alert">{err}</Banner></div>}
      {chosen && (
        <div className="mt-auto pt-8 pb-6 lg:mt-0 lg:pb-0">
          <Button full loading={busy} working="Opening" className="lg:w-auto lg:flex-none" onClick={() => onStart(chosen.id)}>Practise {chosen.name}</Button>
        </div>
      )}
    </div>
  );
}

/** D2 loading: the course letters straight away, grey blocks for the rest. */
function CourseSkeleton({ code, title }: { code: string; title: string }) {
  return (
    <div className="flex flex-col gap-5 px-6 lg:max-w-[720px] lg:px-0" aria-busy="true" aria-label="Loading">
      <BackBar />
      <div className="flex items-center gap-4">
        {code ? <CourseTile code={code} size={72} /> : <Skeleton className="h-[72px] w-[72px] rounded-[16px]" />}
        <div className="flex flex-1 flex-col gap-2">
          {code ? <h1 className="font-display text-[36px] leading-none">{code}</h1> : <Skeleton className="h-8 w-1/2" />}
          {title ? <span className="sr-only">{title}</span> : null}
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
      <div className="flex gap-2.5"><Skeleton className="h-[84px] flex-1 rounded-[18px]" /><Skeleton className="h-[84px] flex-1 rounded-[18px]" /></div>
      <h2 className="pt-2 text-[21px] font-bold">Ways to practise</h2>
      <div className="divide-y divide-line">
        {[0, 1, 2, 3, 4].map((k) => (
          <div key={k} className="flex items-center gap-4 py-3.5">
            <Skeleton className="h-[52px] w-[52px] rounded-[16px]" />
            <div className="flex flex-1 flex-col gap-2.5"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-3/5" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
