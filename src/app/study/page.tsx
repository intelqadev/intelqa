"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { GRADES, clozeAnswer, intervalLabel, schedule, type CardState, type Grade } from "@/shared/cards";
import { Gate } from "@/components/gate";
import { KeyedBySearch } from "@/components/keyed";
import { CardFront } from "@/components/card-face";
import { Banner, Skeleton } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";
import { AppTop, BackButton, Empty } from "@/components/account/ui";

type StudyCard = { id: string; kind: "basic" | "cloze"; front: string; back: string; concept: string | null; deck: string; state: CardState | null; /** Who wrote the notes, when a centre or ambassador did. */ source?: string | null };
type Session = { course: { id: string; code: string; title: string }; cards: StudyCard[]; nextDueAt: string | null };

export default function StudyPage() {
  return (
    <Gate>
      <Suspense>
        <KeyedBySearch>
          <Load />
        </KeyedBySearch>
      </Suspense>
    </Gate>
  );
}

/** Always fetched live, never from the saved copy: an old queue would show cards already graded. */
function Load() {
  const courseId = useSearchParams().get("course") ?? "";
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let gone = false;
    api<Session>(`/cards/session?course=${courseId}`).then(
      (s) => !gone && setSession(s),
      (e) => !gone && setError(e as ApiError),
    );
    return () => {
      gone = true;
      setSession(null);
      setError(null);
    };
  }, [courseId, tick]);

  if (error?.status === 402) {
    return (
      <Shell>
        <div className="pt-3 pb-4 lg:pt-0"><BackButton close href="/cards" /></div>
        <Empty glyph="gem" title="Flashcards are part of Premium" action={<ButtonLink href="/me/premium" full className="lg:w-[168px] lg:flex-none">See Premium</ButtonLink>}>
          They bring back what you are about to forget, made from your course notes.
        </Empty>
      </Shell>
    );
  }
  if (error) {
    return (
      <Shell>
        <div className="pt-3 pb-4 lg:pt-0"><BackButton close href="/cards" /></div>
        <Empty glyph={error.offline ? "offline" : "report"} tone={error.offline ? "raised" : "bad"} title={error.offline ? "Flashcards need data" : "These cards did not open"} action={<Button full className="lg:w-[168px] lg:flex-none" onClick={() => setTick((t) => t + 1)}>Try again</Button>}>
          {error.offline ? "Connect, then try again. Your progress so far is saved." : error.message}
        </Empty>
      </Shell>
    );
  }
  if (!session) {
    return (
      <Shell>
        <div className="flex items-center gap-2 pt-3 pb-4 lg:pt-0"><BackButton close href="/cards" /><Skeleton className="h-5 w-44" /></div>
        <Skeleton className="h-2 w-full rounded-full" />
        <Skeleton className="mt-5 min-h-[420px] flex-1 rounded-[32px] lg:h-[366px] lg:min-h-0 lg:flex-none" />
      </Shell>
    );
  }
  return <Study session={session} onMore={() => setTick((t) => t + 1)} />;
}

type Graded = { id: string; grade: Grade; reviews: number };

/**
 * Sends grades in order, in the background, so a slow network never holds up the next card. A grade stays
 * in line until the server has it; the server ignores one it already counted.
 */
function useGrades() {
  const line = useRef<Graded[]>([]);
  const running = useRef(false);
  const [waiting, setWaiting] = useState(0);
  const [stuck, setStuck] = useState(false);

  const flush = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setStuck(false);
    while (line.current.length) {
      const { id, ...body } = line.current[0];
      try {
        await api(`/cards/${id}/grade`, { method: "POST", body });
      } catch (e) {
        const err = e as ApiError;
        // No connection or a server fault: keep it for later. Anything else (a removed card) won't improve.
        if (err.offline || err.status >= 500) {
          setStuck(true);
          break;
        }
      }
      line.current.shift();
      setWaiting(line.current.length);
    }
    running.current = false;
  }, []);

  useEffect(() => {
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [flush]);

  const send = useCallback((g: Graded) => {
    line.current.push(g);
    setWaiting(line.current.length);
    void flush();
  }, [flush]);
  return { send, flush, waiting, stuck };
}

/** How many other cards go by before one still being learned comes back. */
const GAP: Record<Grade, number> = { again: 3, hard: 8, good: 0, easy: 0 };
const NAMES: Record<Grade, string> = { again: "Forgot", hard: "Hard", good: "Good", easy: "Easy" };

/** The back as drawn: a short answer as the heading, any explanation under it. */
function backParts(card: StudyCard): { title: string | null; body: string | null } {
  const back = card.back?.trim() ?? "";
  if (card.kind === "cloze") return { title: clozeAnswer(card.front) || null, body: back || null };
  const nl = back.indexOf("\n");
  if (nl > 0) return { title: back.slice(0, nl).trim(), body: back.slice(nl + 1).trim() || null };
  return back.length <= 48 ? { title: back, body: null } : { title: null, body: back };
}

/** G7–G10 */
function Study({ session, onMore }: { session: Session; onMore: () => void }) {
  const [queue, setQueue] = useState(session.cards);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const [now] = useState(() => Date.now());
  const grades = useGrades();
  const card = queue[0];

  const grade = useCallback((g: Grade) => {
    if (!card) return;
    const state = schedule(card.state, g);
    grades.send({ id: card.id, grade: g, reviews: card.state?.reviews ?? 0 });
    const rest = queue.slice(1);
    if (state.intervalDays === 0) rest.splice(Math.min(GAP[g], rest.length), 0, { ...card, state });
    else setDone((d) => d + 1);
    setQueue(rest);
    setShown(false);
  }, [card, queue, grades]);

  // Laptop: space shows the answer, 1 to 4 grade it.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!shown && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setShown(true);
      } else if (shown && GRADES[Number(e.key) - 1]) grade(GRADES[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [shown, grade]);

  const unsent = grades.stuck && (
    <div className="pt-4">
      <Banner tone="warn" icon="offline" action={<button className="min-h-11 px-1 font-bold" onClick={() => void grades.flush()}>Retry</button>}>
        {grades.waiting} answer{grades.waiting === 1 ? "" : "s"} not saved yet. Keep this page open.
      </Banner>
    </div>
  );

  if (!card) {
    const next = session.nextDueAt ? new Date(session.nextDueAt) : null;
    const tomorrow = next && next.getTime() - now < 36 * 3600e3;
    const when = next ? (tomorrow ? "tomorrow" : next.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })) : null;
    return (
      <Shell>
        <div className="pt-3 pb-4 lg:pt-0"><BackButton close href="/cards" /></div>
        {unsent}
        <Empty
          glyph="check"
          title={done ? `${done} card${done === 1 ? "" : "s"} done` : "Nothing to review right now"}
          action={<ButtonLink href="/cards" full className="lg:w-[200px] lg:flex-none">Back to flashcards</ButtonLink>}
          second={done > 0 ? <Button kind="quiet" full className="lg:w-auto lg:flex-none" disabled={grades.waiting > 0} onClick={onMore}>Check for more in {session.course.code}</Button> : undefined}
        >
          {done
            ? `They will come back just before you'd forget them.${when ? ` Next review is ${when}.` : ""}`
            : when
              ? `Your next cards are ready ${when}.`
              : "New cards show up here when they are added."}
        </Empty>
      </Shell>
    );
  }

  const total = done + queue.length;
  const back = backParts(card);
  const label = shown ? "Answer" : card.kind === "cloze" ? "Fill the gap" : "Question";
  return (
    <Shell>
      <div className="flex items-center gap-2 pt-3 pb-4 lg:pt-0">
        <BackButton close href="/cards" />
        <strong className="min-w-0 flex-1 truncate text-[18px] font-bold text-ink lg:text-[15px]">{[session.course.code, card.concept ?? card.deck].filter(Boolean).join(", ")}</strong>
        <span className="flex-none text-[16px] text-ink2 tabular lg:text-[13px]">{done + 1} of {total}</span>
      </div>
      <span className="block h-2 w-full overflow-hidden rounded-full bg-raised2" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total} aria-label="Cards done">
        <span className="block h-full rounded-full bg-ink transition-[width] duration-300 ease-out" style={{ width: `${(done / Math.max(1, total)) * 100}%` }} />
      </span>
      {unsent}
      <div
        className={`mt-5 flex min-h-[420px] flex-1 flex-col rounded-[32px] p-7 lg:h-[366px] lg:min-h-0 lg:flex-none lg:rounded-[28px] lg:p-4 ${shown ? "bg-sky text-navy" : "bg-raised text-ink"}`}
        aria-live="polite"
      >
        <span className="text-[16px] font-bold lg:text-[11px]">{label}</span>
        <div className="flex flex-1 flex-col justify-center gap-4 lg:gap-2">
          {shown ? (
            <>
              {back.title && <strong className="font-display text-[44px] leading-[1.08] lg:text-[28px]"><MathText text={back.title} /></strong>}
              {back.body && <p className="text-[19px] leading-relaxed lg:text-[14px]"><MathText text={back.body} /></p>}
              {!back.title && !back.body && <strong className="font-display text-[34px] leading-[1.08] lg:text-[26px]"><CardFront kind={card.kind} front={card.front} shown /></strong>}
            </>
          ) : (
            <strong className="font-display text-[44px] leading-[1.08] lg:text-[28px]"><CardFront kind={card.kind} front={card.front} shown={false} /></strong>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 pt-6 lg:pt-5" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {card.source && !shown && <span className="text-center text-[16px] text-ink2 lg:text-[13px]">Notes from {card.source}</span>}
        {shown ? (
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="How well did you remember it?">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => grade(g)}
                className={`flex h-[86px] flex-col items-center justify-center gap-1 rounded-[18px] transition-colors duration-[120ms] lg:h-[50px] lg:rounded-[12px] ${
                  g === "good" ? "bg-accent text-on-accent hover:bg-accent-hover" : "border-[1.5px] border-line bg-surface text-ink hover:bg-raised"
                }`}
              >
                <strong className="text-[18px] font-bold lg:text-[13px]">{NAMES[g]}</strong>
                <span className="text-[15px] lg:text-[11px]">{intervalLabel(schedule(card.state, g))}</span>
              </button>
            ))}
          </div>
        ) : (
          <Button full className="lg:w-full" onClick={() => setShown(true)}>Show answer</Button>
        )}
      </div>
    </Shell>
  );
}

/** Outside the tab layout: own desktop top bar, phone column, 550px column on desktop. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <AppTop />
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pb-5 lg:max-w-[550px] lg:flex-none lg:px-0 lg:pt-10">{children}</div>
    </div>
  );
}
