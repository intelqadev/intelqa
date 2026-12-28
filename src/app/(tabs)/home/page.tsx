"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/use-online";
import { useDownloads } from "@/lib/use-downloads";
import { startOnline } from "@/lib/start";
import { isPremiumError } from "@/lib/premium";
import type { Home } from "@/lib/types";
import { enablePush, markAsked, shouldAskForPush } from "@/lib/push";
import { QuizCard, contentLine } from "@/components/quiz-card";
import { RenewalBanner } from "@/components/premium";
import { Banner, Skeleton, Tag, fmtClock } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { CourseRow } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Logo } from "@/components/ui/logo";
import {
  IconTile,
  LevelRing,
  Modal,
  ModalText,
  ModalTitle,
  NavyButton,
  QuietButton,
  SectionHead,
  StatePage,
  WeekDots,
  FlameDot,
  courseName,
  coursesWord,
  ordinal,
  plural,
  useUnread,
  type MeMore,
} from "@/components/practice/ui";
import { MIN_RANKED_ATTEMPTS } from "@/shared/game";

type Course = Home["courses"][number] & { weakest?: string | null };
type Path = MeMore["path"];

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

export default function HomePage() {
  const { me } = useAuth();
  const path = (me as MeMore | null)?.path ?? "university";
  const { data, loading, staleAt, error, reload } = useApi<Home>("/me/home");
  const online = useOnline();
  const downloads = useDownloads();
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [startErr, setStartErr] = useState<string | null>(null);

  if (!data && loading) return <HomeSkeleton />;
  if (!data) {
    // C6: the server is down (or we're offline) and nothing is saved yet. Saved papers still work.
    const saved = !!downloads.courses?.length;
    const down = !error || error.offline || error.status >= 500;
    return (
      <>
        <PhoneHeader xp={me?.xp.total} />
        <StatePage
          glyph={online ? "alert" : "offline"}
          title={!online ? "No network" : down ? "We are fixing something" : "Home did not load"}
          actions={
            <>
              {saved && <ButtonLink href="/practise" full className="lg:w-auto lg:flex-none">Practise offline</ButtonLink>}
              {saved ? <QuietButton onClick={reload}>Try again</QuietButton> : <Button full className="lg:w-auto lg:flex-none" onClick={reload}>Try again</Button>}
            </>
          }
        >
          {down || !online ? `Your scores and streak are safe.${saved ? " You can still practise the papers saved on this phone." : " Check your connection and try again."}` : error?.message}
        </StatePage>
      </>
    );
  }

  const offline = !online;
  const first = data.courses.find((c) => c.papers > 0 || c.quizzes > 0);
  async function quickDrill(courseId: string) {
    setStarting(true);
    setStartErr(null);
    try {
      router.push(await startOnline({ mode: "drill", courseId, size: 10 }));
    } catch (e) {
      if (!isPremiumError(e)) setStartErr((e as Error).message);
      setStarting(false);
    }
  }

  const quizzes = !offline && data.quizzes?.length ? (
    <section className="flex flex-col">
      <SectionHead title="Quizzes to do" link={{ label: "See all", href: "/practise" }} />
      <div className="divide-y divide-line">
        {data.quizzes.map((q) => <QuizCard key={q.id} q={q} />)}
      </div>
    </section>
  ) : null;

  const courses = <CourseList data={data} path={path} offline={offline} downloads={downloads} />;

  // C1: nothing done yet, so one clear action.
  if (data.firstTime && first && !offline) {
    return (
      <>
        <PhoneHeader xp={data.xp.total} />
        <div className="flex flex-col gap-6 px-6 pb-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12 lg:px-0">
          <div className="flex flex-col gap-6">
            <h1 className="font-display text-[34px] leading-[1.06] lg:text-[38px]" style={{ textWrap: "balance" }}>
              Welcome, {data.firstName}. Let&apos;s see what you know.
            </h1>
            <div className="flex flex-col gap-5 rounded-[28px] bg-sky p-6 text-navy lg:p-7">
              <span className="text-[15px] font-bold">Start here, 3 minutes</span>
              <strong className="font-display text-[34px] leading-[1.08]">10-question {courseName(first, path)} drill</strong>
              <div className="lg:w-[220px]">
                <NavyButton busy={starting} onClick={() => quickDrill(first.id)}>Start practice</NavyButton>
              </div>
            </div>
            {startErr && <Banner tone="bad" icon="alert">{startErr}</Banner>}
          </div>
          <div className="flex flex-col gap-4">
            {quizzes}
            {courses}
          </div>
        </div>
        <Moments moment={data.moment} onRestart={() => first && quickDrill(first.id)} />
        {!data.moment && <PushAsk />}
      </>
    );
  }

  const savedCount = data.courses.filter((c) => downloads.has(c.id)).length;
  const challenge = <Challenge data={data} path={path} offline={offline} />;

  return (
    <>
      <PhoneHeader xp={data.xp.total} />
      <div className="flex flex-col gap-5 px-6 pb-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12 lg:px-0">
        <div className="flex min-w-0 flex-col gap-5">
          {offline ? (
            <Banner icon="offline" title="No network">
              {savedCount ? `${savedCount === 1 ? "One course is" : `${savedCount === 2 ? "Two" : savedCount} courses are`} saved on this phone.` : "Nothing is saved on this phone yet."}
            </Banner>
          ) : staleAt ? (
            <Banner tone="warn" icon="alert" action={<button type="button" className="font-bold" onClick={reload}>Retry</button>}>
              Couldn&apos;t refresh. Showing what you had at {new Date(staleAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.
            </Banner>
          ) : null}
          {/* J11: renders nothing unless Premium is close to ending. */}
          {!offline && <RenewalBanner />}
          <TopCard data={data} path={path} offline={offline} first={first} starting={starting} onQuick={quickDrill} />
          {startErr && <Banner tone="bad" icon="alert">{startErr}</Banner>}
          {challenge}
          <div className="lg:hidden">{quizzes}</div>
          {courses}
          {!offline && <div className="pt-2 lg:hidden"><ButtonLink href="/practise" full>Start practice</ButtonLink></div>}
        </div>
        <div className="hidden flex-col gap-6 lg:flex">
          {quizzes}
          <LevelCard level={data.xp.level} />
          <ButtonLink href="/practise" full>Start practice</ButtonLink>
        </div>
      </div>
      <Moments moment={data.moment} onRestart={() => (first ? quickDrill(first.id) : router.push("/practise"))} />
      {!data.moment && !offline && <PushAsk />}
    </>
  );
}

/** Phones only: the logo, XP and the bell. Desktop has them in the top bar. */
function PhoneHeader({ xp }: { xp?: number }) {
  const unread = useUnread();
  return (
    <div className="flex h-[72px] items-center justify-between px-6 lg:hidden">
      <Logo size={30} />
      <div className="flex items-center gap-2">
        {xp != null && <span className="text-[15px] font-bold tabular">{xp.toLocaleString()} XP</span>}
        <Link href="/me/notifications" aria-label={unread ? "Notifications, some unread" : "Notifications"} className="relative -mr-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised">
          <Icon name="bell" size={24} />
          {unread && <span className="absolute top-2 right-2.5 h-2.5 w-2.5 rounded-full border-2 border-bg bg-coral" />}
        </Link>
      </div>
    </div>
  );
}

/**
 * The sky card at the top: an unfinished session (C4) comes first, then a streak about to end (C3),
 * then the exam countdown for JAMB and professional students (C7, C8), else the week (C2).
 */
function TopCard({ data, path, offline, first, starting, onQuick }: { data: Home; path: Path; offline: boolean; first?: Course; starting: boolean; onQuick: (id: string) => void }) {
  const { me } = useAuth();
  const more = me as MeMore | null;
  const s = data.streak;
  const atRisk = s.current > 0 && !s.practisedToday && new Date().getHours() >= 20 && !offline;
  const resume = !offline ? data.resume : null;
  const now = useNow(!!resume?.deadlineAt || atRisk);

  if (resume) {
    const left = resume.deadlineAt ? Math.max(0, (Date.parse(resume.deadlineAt) - now) / 1000) : null;
    const what = resume.mode === "quiz" ? resume.session ?? "quiz" : resume.session ? `${resume.session} ${resume.mode === "exam" ? "exam" : resume.mode}` : resume.mode === "drill" ? "quick drill" : resume.mode;
    return (
      <SkyCard>
        <span className="text-[15px] font-bold">Unfinished</span>
        <strong className="font-display text-[36px] leading-[1.06]">{resume.courseCode}, {what}</strong>
        <span className="text-[18px]">{resume.answered} of {resume.total} answered{left != null ? `, ${fmtClock(left)} left` : ""}</span>
        <span className="block h-2.5 overflow-hidden rounded-full bg-white/70" role="progressbar" aria-valuenow={resume.answered} aria-valuemin={0} aria-valuemax={resume.total}>
          <span className="block h-full rounded-full bg-navy" style={{ width: `${(resume.answered / Math.max(1, resume.total)) * 100}%` }} />
        </span>
        <NavyButton href={`/session?id=${resume.id}`}>Resume</NavyButton>
      </SkyCard>
    );
  }

  if (atRisk) {
    const end = s.endsAt ? Date.parse(s.endsAt) : new Date().setHours(24, 0, 0, 0);
    const left = Math.max(0, (end - now) / 1000);
    const h = Math.floor(left / 3600);
    const m = Math.floor((left % 3600) / 60);
    return (
      <SkyCard>
        <strong className="font-display text-[38px] leading-[1.04]">{s.current}-day streak ends at midnight</strong>
        <WeekDots current={s.current} practisedToday={false} />
        <span className="text-[18px] leading-snug">
          {h ? `${plural(h, "hour")} ` : ""}{plural(m, "minute")} left. One 10-question drill keeps it alive.
        </span>
        {first && <NavyButton busy={starting} onClick={() => onQuick(first.id)}>Quick 10</NavyButton>}
        <span className="flex items-center gap-2.5 text-[15px]">
          <Icon name="snow" size={20} />
          {s.freezes > 0 ? `You have ${plural(s.freezes, "freeze")} saved` : "No freeze saved. Seven days in a row earns one."}
        </span>
      </SkyCard>
    );
  }

  if (path === "jamb" || path === "professional") {
    const n = data.courses.length;
    const word = coursesWord(path);
    const cd = more?.countdown ?? null;
    if (cd) {
      const weeks = Math.round(cd.days / 7);
      // A rough "how close is it" bar over a semester-length run-up; the number is what matters.
      const pct = Math.max(4, Math.min(100, 100 - (cd.days / 182) * 100));
      return (
        <SkyCard>
          <span className="text-[15px] font-bold">{cd.label}</span>
          <strong className="font-display text-[44px] leading-none">{cd.days < 14 ? plural(cd.days, "day") : plural(weeks, "week")}</strong>
          <span className="text-[18px] leading-snug">
            {plural(n, word.slice(0, -1))}.{s.current > 0 ? ` You are on a ${s.current}-day streak.` : " Practise today to start a streak."}
          </span>
          <span className="block h-2.5 overflow-hidden rounded-full bg-white/70" aria-hidden>
            <span className="block h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
          </span>
        </SkyCard>
      );
    }
    const year = new Date().getFullYear() + (new Date().getMonth() >= 5 ? 1 : 0);
    return (
      <SkyCard>
        <span className="text-[15px] font-bold">{path === "jamb" ? `UTME ${year}` : more?.stage ?? "Your exams"}</span>
        <strong className="font-display text-[44px] leading-none">{plural(n, word.slice(0, -1))}</strong>
        <span className="text-[18px] leading-snug">{path === "jamb" ? "Add your exam day to start the countdown." : "Pick your exam diet to start the countdown."}</span>
        {!offline && <NavyButton href="/me/settings?path=1">{path === "jamb" ? "Add exam day" : "Pick your diet"}</NavyButton>}
      </SkyCard>
    );
  }

  return (
    <SkyCard>
      <strong className="font-display text-[38px] leading-[1.04]">{s.current > 0 ? `${s.current}-day streak` : "Start a streak today"}</strong>
      <WeekDots current={s.current} practisedToday={s.practisedToday} />
    </SkyCard>
  );
}

function SkyCard({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-5 rounded-[28px] bg-sky p-6 text-navy lg:px-6 lg:py-6">{children}</section>;
}

/** "Today's challenge": Start, Done, or needs data. */
function Challenge({ data, path, offline }: { data: Home; path: Path; offline: boolean }) {
  const d = data.daily;
  if (!d) return null;
  const course = data.courses.find((c) => c.id === d.courseId);
  const name = course ? courseName(course, path) : d.courseCode;
  const done = d.mine && d.mine.score != null;
  const started = d.mine && d.mine.score == null;
  const href = started ? `/session?id=${d.mine!.attemptId}` : `/daily?course=${d.courseId}`;
  return (
    <section className="flex items-center gap-4 border-b border-line pb-5">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="text-[21px] font-bold tracking-[-0.01em] lg:text-[19px]">Today&apos;s challenge</h2>
        <span className="text-[15px] text-ink3">
          {offline
            ? "Needs data, so everyone gets the same set"
            : done
              ? `Done, ${d.mine!.score} out of 10 in ${fmtClock(d.mine!.timeTakenSec ?? 0)}`
              : started
                ? `${name}, started. Finish before midnight`
                : `${name}, 10 questions`}
          {!offline && !done && !started && <span className="hidden lg:inline">, 8 minutes</span>}
        </span>
      </div>
      {offline ? (
        <Icon name="offline" size={24} color="var(--ink2)" label="Needs data" />
      ) : done ? (
        <Link href={href} aria-label="See today's result"><Tag tone="ok">Done</Tag></Link>
      ) : (
        <ButtonLink href={href} size="md" className="h-[52px] px-6 text-[17px]">{started ? "Resume" : "Start"}</ButtonLink>
      )}
    </section>
  );
}

/** "Your courses": rank on the right; offline, what's saved and what isn't (C5). */
function CourseList({ data, path, offline, downloads }: { data: Home; path: Path; offline: boolean; downloads: ReturnType<typeof useDownloads> }) {
  const word = coursesWord(path);
  const list = offline ? [...data.courses].sort((a, b) => Number(downloads.has(b.id)) - Number(downloads.has(a.id))) : data.courses;
  const saved = (id: string) => downloads.courses?.find((b) => b.courseId === id)?.data.papers.length ?? 0;
  const test = path === "professional" ? "mock" : "test";
  return (
    <section className="flex flex-col">
      <SectionHead title={`Your ${word}`} link={offline ? undefined : { label: "Add or remove", href: "/practise/courses" }} />
      {list.length === 0 ? (
        <p className="py-4 text-[15px] text-ink3">No {word} yet. Add them with Add or remove.</p>
      ) : (
        <div className="divide-y divide-line">
          {list.map((c: Course) => {
            const isSaved = downloads.has(c.id);
            const name = courseName(c, path);
            if (offline) {
              return (
                <CourseRow
                  key={c.id}
                  code={c.code}
                  title={name}
                  sub={isSaved ? `Saved, ${plural(saved(c.id), "paper")}` : "Not downloaded"}
                  muted={!isSaved}
                  href={isSaved ? `/course?id=${c.id}` : undefined}
                  right={isSaved ? <Icon name="download" size={24} label="Saved on this phone" /> : undefined}
                />
              );
            }
            const left = Math.max(1, MIN_RANKED_ATTEMPTS - c.rankedAttempts);
            const sub = !contentLine(c)
              ? "Nothing here yet"
              : c.weakest
                ? `Weakest: ${c.weakest}`
                : c.rank
                  ? `${ordinal(c.rank.rank)} of ${c.rank.total.toLocaleString()}${c.moved ? `, ${c.moved > 0 ? "up" : "down"} ${Math.abs(c.moved)} this week` : ""}`
                  : `${plural(left, `more ${test}`, `more ${test}s`)} to get ranked`;
            return (
              <CourseRow
                key={c.id}
                code={c.code}
                title={name}
                sub={sub}
                href={`/course?id=${c.id}`}
                right={c.rank ? ordinal(c.rank.rank) : undefined}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Desktop: the level dial and how far to the next one. */
function LevelCard({ level }: { level: Home["xp"]["level"] }) {
  const span = level.next ? level.next.xp - level.xp : 1;
  const progress = level.next ? 1 - level.toNext / span : 1;
  return (
    <Link href="/me" className="flex items-center gap-5 rounded-[24px] bg-navy px-6 py-5 text-white">
      <LevelRing level={level.n} progress={progress} size={64} />
      <span className="flex flex-col gap-0.5">
        <strong className="text-[17px]">{level.name}</strong>
        <span className="text-[14px] text-white/80">{level.next ? `${level.toNext.toLocaleString()} XP to ${level.next.name}` : "Top level"}</span>
      </span>
    </Link>
  );
}

/** C11: our own sheet first; the browser prompt only appears after "Turn on", so a no here doesn't block us for good. */
function PushAsk() {
  const [open, setOpen] = useState(() => shouldAskForPush());
  const [busy, setBusy] = useState(false);
  const close = () => {
    markAsked();
    setOpen(false);
  };
  return (
    <Modal open={open} onClose={close} label="Reminders">
      <IconTile glyph="bell" tone="sky" />
      <ModalTitle>Want a reminder?</ModalTitle>
      <ModalText>We only message you about your streak, new past papers for your courses, and corrected scores. At most once a day.</ModalText>
      <div className="flex flex-col gap-2">
        <Button full loading={busy} working="Turning on" onClick={async () => { setBusy(true); await enablePush().catch(() => {}); setBusy(false); setOpen(false); }}>Turn on reminders</Button>
        <QuietButton onClick={close}>Not now</QuietButton>
      </div>
    </Modal>
  );
}

/** C9 (a freeze saved the streak) and C10 (the streak ended). Each is shown once. */
function Moments({ moment, onRestart }: { moment: Home["moment"]; onRestart: () => void }) {
  const key = moment ? `iq-moment-${moment.kind}-${moment.on}` : "";
  const [seen, setSeen] = useState(() => {
    try {
      return !key || localStorage.getItem(key) === "1";
    } catch {
      return true;
    }
  });
  if (!moment || seen) return null;
  const close = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setSeen(true);
  };
  if (moment.kind === "freeze") {
    return (
      <Modal open onClose={close} label="Streak freeze used">
        <span className="flex h-[96px] w-[96px] items-center justify-center rounded-full bg-sun text-navy" aria-hidden>
          <FlameDot size={44} />
        </span>
        <ModalTitle>A freeze saved your {moment.days}-day streak</ModalTitle>
        <ModalText>
          You missed yesterday, so we used one. You have {moment.freezesLeft} left. Seven days in a row earns another.
        </ModalText>
        <Button full onClick={close}>Keep going</Button>
      </Modal>
    );
  }
  return (
    <Modal open onClose={close} label="Streak ended">
      <span className="flex h-[52px] w-[52px] items-center justify-center rounded-[16px] bg-raised text-ink" aria-hidden>
        <Icon name="flame" size={22} />
      </span>
      <ModalTitle>Your {moment.days}-day streak ended</ModalTitle>
      <ModalText>Ten questions today starts a new one.</ModalText>
      <div className="flex flex-col gap-2">
        <Button full onClick={() => { close(); onRestart(); }}>Start a new streak</Button>
        <QuietButton onClick={close}>Not now</QuietButton>
      </div>
    </Modal>
  );
}

/** C2 loading: grey blocks where the streak, challenge and lists will be. */
function HomeSkeleton() {
  const row = (k: number) => (
    <div key={k} className="flex items-center gap-4 py-3.5">
      <Skeleton className="h-[52px] w-[52px] rounded-[16px]" />
      <div className="flex flex-1 flex-col gap-2.5"><Skeleton className="h-4 w-[45%]" /><Skeleton className="h-3 w-[65%]" /></div>
    </div>
  );
  return (
    <>
      <div className="flex h-[72px] items-center justify-between px-6 lg:hidden">
        <Logo size={30} />
        <Icon name="bell" size={24} />
      </div>
      <div className="flex flex-col gap-5 px-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:px-0" aria-busy="true" aria-label="Loading">
        <div className="flex flex-col gap-5">
          <Skeleton className="h-[190px] rounded-[28px]" />
          <div className="flex items-center justify-between border-b border-line pb-5">
            <div className="flex flex-col gap-2.5"><Skeleton className="h-5 w-[190px]" /><Skeleton className="h-3.5 w-[140px]" /></div>
            <Skeleton className="h-[56px] w-[96px] rounded-[16px]" />
          </div>
          <Skeleton className="h-5 w-[150px]" />
          <div className="divide-y divide-line">{[0, 1, 2].map(row)}</div>
        </div>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-[140px]" />
          <div className="divide-y divide-line">{[0, 1].map(row)}</div>
        </div>
      </div>
    </>
  );
}
