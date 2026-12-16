"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { GRADES, intervalLabel, schedule, type CardState, type Grade } from "@/shared/cards";
import { Gate } from "@/components/gate";
import { KeyedBySearch } from "@/components/keyed";
import { CardFront } from "@/components/card-face";
import { Perks } from "@/components/premium";
import { AppBar, Banner, Bar, EmptyState, Screen } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";
import { Spinner } from "@/components/ui/icon";

type StudyCard = { id: string; kind: "basic" | "cloze"; front: string; back: string; concept: string | null; deck: string; state: CardState | null };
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
      <Screen>
        <AppBar title="Flashcards" lead="close" />
        <main className="flex flex-1 flex-col gap-6 px-5 pt-4">
          <strong className="font-display text-[32px] leading-tight">{error.message}</strong>
          <Perks />
        </main>
        <div className="px-5 pb-6"><ButtonLink href="/me/premium" full>See Premium</ButtonLink></div>
      </Screen>
    );
  }
  if (error) {
    return (
      <Screen>
        <AppBar title="Flashcards" lead="close" />
        <div className="flex-1"><EmptyState glyph={error.offline ? "offline" : "alert"} title={error.offline ? "You're offline" : "Couldn't open these cards"}>{error.offline ? "Flashcards need data." : error.message}</EmptyState></div>
        <div className="px-5 pb-6"><Button full onClick={() => setTick((t) => t + 1)}>Try again</Button></div>
      </Screen>
    );
  }
  if (!session) return <Screen className="items-center justify-center"><Spinner size={32} color="var(--accent)" /></Screen>;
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

const LABEL: Record<Grade, [string, string]> = {
  again: ["Forgot", "bg-bad-tint text-bad-text"],
  hard: ["Hard", "bg-flag-tint text-flag-text"],
  good: ["Good", "bg-ok-tint text-ok-text"],
  easy: ["Easy", "bg-accent-tint text-accent-text"],
};
/** How many other cards go by before one still being learned comes back. */
const GAP: Record<Grade, number> = { again: 3, hard: 8, good: 0, easy: 0 };

function Study({ session, onMore }: { session: Session; onMore: () => void }) {
  const [queue, setQueue] = useState(session.cards);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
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
    <Banner tone="warn" icon="offline" action={<button className="font-bold" onClick={() => void grades.flush()}>Retry</button>}>
      {grades.waiting} answer{grades.waiting === 1 ? "" : "s"} not saved yet. Keep this page open.
    </Banner>
  );

  if (!card) {
    const next = session.nextDueAt ? new Date(session.nextDueAt) : null;
    return (
      <Screen>
        <AppBar title="Flashcards" sub={session.course.code} lead="close" />
        <main className="flex flex-1 flex-col gap-5 px-5">
          {unsent}
          <EmptyState glyph="check" tone="ok" title={done ? `${done} card${done === 1 ? "" : "s"} done` : "Nothing to review right now"}>
            {done
              ? "They'll come back just before you'd forget them. See you tomorrow."
              : next
                ? `Your next cards are ready ${next.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}.`
                : "New cards will show up here when they're added."}
          </EmptyState>
        </main>
        <div className="flex flex-col gap-2 px-5 pb-6">
          <ButtonLink href="/cards" full>Other courses</ButtonLink>
          {done > 0 && <Button kind="ghost" full disabled={grades.waiting > 0} onClick={onMore}>Check for more in {session.course.code}</Button>}
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <AppBar title={session.course.code} sub={card.concept ?? card.deck} lead="close">
        <span className="pr-3 font-mono text-[13px] text-ink2">{queue.length} left</span>
      </AppBar>
      <div className="px-5"><Bar pct={(done / (done + queue.length)) * 100} /></div>
      <main className="flex flex-1 flex-col gap-4 px-5 pt-5 pb-4">
        {unsent}
        <div className="flex flex-1 flex-col justify-center gap-6 rounded-3xl border border-line bg-surface p-7" aria-live="polite">
          {!card.state && <span className="self-start rounded-md bg-accent-tint px-1.5 py-0.5 font-mono text-[11px] font-bold text-accent-text">NEW</span>}
          <p className="text-[21px] leading-relaxed font-medium"><CardFront kind={card.kind} front={card.front} shown={shown} /></p>
          {shown && card.back && (
            <p className={`border-t border-line pt-6 leading-relaxed ${card.kind === "cloze" ? "text-[15px] text-ink2" : "text-[19px]"}`}><MathText text={card.back} /></p>
          )}
        </div>
      </main>
      <div className="px-5 pt-1" style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}>
        {shown ? (
          <div className="grid grid-cols-4 gap-2" role="group" aria-label="How well did you remember it?">
            {GRADES.map((g) => (
              <button key={g} onClick={() => grade(g)} className={`flex h-[66px] flex-col items-center justify-center gap-0.5 rounded-xl ${LABEL[g][1]}`}>
                <strong className="text-[15px]">{LABEL[g][0]}</strong>
                <span className="text-xs">{intervalLabel(schedule(card.state, g))}</span>
              </button>
            ))}
          </div>
        ) : (
          <Button full onClick={() => setShown(true)}>Show answer</Button>
        )}
      </div>
    </Screen>
  );
}
