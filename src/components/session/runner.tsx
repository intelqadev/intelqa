"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ReviewQuestion, SessionQuestion } from "@/lib/types";
import { useOnline } from "@/lib/use-online";
import { Banner, Pill, Tag, fmtClock } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Option, type OptionState } from "@/components/ui/option";
import { MathText } from "@/components/ui/math-text";
import { Modal, ModalText, ModalTitle, NavyButton, QuietButton, StatePage, plural } from "@/components/practice/ui";
import { LETTERS, type Mode } from "@/shared/game";

export type Answer = { choice: number | null; flagged: boolean; timeSpentMs: number };

export type Feedback = { correct: boolean; question: ReviewQuestion; xp: number };

/** Everything the runner needs from either an online session or an offline one. */
export type Driver = {
  mode: Mode;
  /** Short name for the phone header: "MTH 101", or the topic ("Indices"). */
  title: string;
  /** Longer name for the desktop bar and messages: "MTH 101, 2023 exam". */
  subtitle: string;
  questions: SessionQuestion[];
  initial: Record<string, Answer>;
  /** Deadline in local clock milliseconds (already corrected for server clock skew). */
  deadline: number | null;
  negativeMark: number;
  instantFeedback: boolean;
  offline: boolean;
  save: (questionId: string, a: Answer) => void;
  check?: (questionId: string, choice: number | null) => Promise<Feedback>;
  /** Grades and returns the URL of the result screen. */
  submit: (auto: boolean) => Promise<string>;
  onAsk?: (questionId: string, choice: number | null) => void;
  onLeave: () => void;
};

const DATA_SAVER_KEY = "iq-data-saver";
export function dataSaverOn() {
  try {
    return localStorage.getItem(DATA_SAVER_KEY) !== "0";
  } catch {
    return true;
  }
}

/** What the session is called in messages: "exam", "quiz", "drill". */
function noun(mode: Mode) {
  return mode === "exam" || mode === "challenge" ? "exam" : mode === "quiz" ? "quiz" : mode === "daily" ? "challenge" : "answers";
}

function penaltyWords(neg: number) {
  return neg === 0.25 ? "a quarter mark" : neg === 0.5 ? "half a mark" : neg === 1 ? "a mark" : `${neg} marks`;
}

export function Runner({ d, onDone }: { d: Driver; onDone: (url: string) => void }) {
  const online = useOnline();
  const [i, setI] = useState(() => {
    const firstOpen = d.questions.findIndex((q) => d.initial[q.id]?.choice == null);
    return firstOpen < 0 ? 0 : firstOpen;
  });
  const [answers, setAnswers] = useState<Record<string, Answer>>(d.initial);
  const [now, setNow] = useState(() => Date.now());
  const [navOpen, setNavOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [phase, setPhase] = useState<"answering" | "timesup" | "grading" | "error">("answering");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [checking, setChecking] = useState(false);
  const [checkErr, setCheckErr] = useState<string | null>(null);
  const enteredAt = useRef(0);
  const vibrated = useRef(false);
  const submitting = useRef(false);

  // Clamp in case the driver changes under us; a session with no questions never reaches here.
  const q = d.questions[Math.min(i, d.questions.length - 1)];
  const a = answers[q.id] ?? { choice: null, flagged: false, timeSpentMs: 0 };
  const total = d.questions.length;
  const answeredCount = Object.entries(answers).filter(([id, x]) => x.choice != null && d.questions.some((y) => y.id === id)).length;
  const flaggedNums = d.questions.map((x, n) => (answers[x.id]?.flagged ? n + 1 : 0)).filter(Boolean);
  const unansweredNums = d.questions.map((x, n) => (answers[x.id]?.choice == null ? n + 1 : 0)).filter(Boolean);
  const left = d.deadline ? Math.max(0, (d.deadline - now) / 1000) : null;
  const low = left != null && left <= 300;
  const instant = d.instantFeedback;

  useEffect(() => {
    enteredAt.current = Date.now();
  }, []);

  const doSubmit = useCallback(
    async (auto: boolean) => {
      if (submitting.current) return;
      submitting.current = true;
      setSubmitOpen(false);
      setNavOpen(false);
      setPhase(auto ? "timesup" : "grading");
      try {
        const url = await d.submit(auto);
        onDone(url);
      } catch (e) {
        submitting.current = false;
        setSubmitError((e as Error).message);
        setPhase("error");
      }
    },
    [d, onDone],
  );

  // Clock. One vibration at one minute; auto-submit at zero.
  useEffect(() => {
    if (!d.deadline || phase !== "answering") return;
    const deadline = d.deadline;
    const t = setInterval(() => {
      const t2 = Date.now();
      setNow(t2);
      const remaining = (deadline - t2) / 1000;
      if (remaining <= 60 && !vibrated.current) {
        vibrated.current = true;
        navigator.vibrate?.(200);
      }
      if (remaining <= 0) doSubmit(true);
    }, 250);
    return () => clearInterval(t);
  }, [d.deadline, phase, doSubmit]);

  // Time spent per question (fair-play evidence and per-question stats).
  const leaveQuestion = useCallback(() => {
    const spent = Date.now() - enteredAt.current;
    enteredAt.current = Date.now();
    return spent;
  }, []);

  function update(qid: string, patch: Partial<Answer>) {
    const spent = leaveQuestion();
    setAnswers((prev) => {
      const cur = prev[qid] ?? { choice: null, flagged: false, timeSpentMs: 0 };
      const next = { ...cur, ...patch, timeSpentMs: cur.timeSpentMs + spent };
      d.save(qid, next);
      return { ...prev, [qid]: next };
    });
  }

  function go(n: number) {
    const spent = leaveQuestion();
    const cur = answers[q.id];
    if (cur && spent > 0) {
      const next = { ...cur, timeSpentMs: cur.timeSpentMs + spent };
      setAnswers((p) => ({ ...p, [q.id]: next }));
      d.save(q.id, next);
    }
    setCheckErr(null);
    setI(Math.max(0, Math.min(total - 1, n)));
    window.scrollTo({ top: 0 });
  }

  async function pick(key: number) {
    if (instant) {
      if (feedback[q.id] || checking) return;
      update(q.id, { choice: key });
      setChecking(true);
      setCheckErr(null);
      try {
        const f = await d.check!(q.id, key);
        setFeedback((p) => ({ ...p, [q.id]: f }));
      } catch (e) {
        setCheckErr((e as Error).message || "We could not check that answer. Try again.");
      } finally {
        setChecking(false);
      }
      return;
    }
    update(q.id, { choice: key });
  }

  // A timed session keeps running while away, so say so before leaving.
  const leave = () => (d.deadline ? setLeaveOpen(true) : d.onLeave());

  // E10: the clock reached zero.
  if (phase === "timesup") {
    return (
      <Frame>
        <StatePage glyph="stopwatch" title="Time is up">
          <p>{answeredCount} of {total} answered. We are submitting your {noun(d.mode)} now.</p>
          <span className="mt-5 block h-2.5 overflow-hidden rounded-full bg-raised2" aria-hidden>
            <span className="block h-full w-2/3 rounded-full bg-ink motion-safe:animate-pulse" />
          </span>
        </StatePage>
      </Frame>
    );
  }
  // F1 loading
  if (phase === "grading") {
    return (
      <Frame>
        <StatePage spinner title={d.mode === "exam" || d.mode === "challenge" ? "Marking your exam" : d.mode === "quiz" ? "Marking your quiz" : "Marking your answers"}>
          This takes a few seconds. Your answers are already saved.
        </StatePage>
      </Frame>
    );
  }
  // F1 error: graded nothing yet, but every answer is on the phone.
  if (phase === "error") {
    const net = !online || !submitError || /connection|network|fetch/i.test(submitError);
    return (
      <Frame>
        <StatePage
          head={<SessionBar title={d.subtitle} onClose={d.onLeave} />}
          glyph={net ? "offline" : "alert"}
          title={net ? `Your ${noun(d.mode) === "answers" ? "answers are" : `${noun(d.mode)} is`} saved, not sent` : "We could not send it"}
          actions={
            <>
              <Button full className="lg:w-auto lg:flex-none" onClick={() => doSubmit(false)}>Try now</Button>
              <QuietButton onClick={d.onLeave}>Go to Home</QuietButton>
            </>
          }
        >
          {net
            ? `All ${answeredCount} answers are on this phone. We keep trying, and send it with the time you finished. Do not clear your browser before then.`
            : `${submitError} Your ${answeredCount} answers are still saved on this phone.`}
        </StatePage>
      </Frame>
    );
  }

  const fb = feedback[q.id];
  const pickedLetter = a.choice == null ? null : LETTERS[q.options.findIndex((o) => o.key === a.choice)];
  const optionState = (key: number): OptionState => {
    if (fb) {
      const correctKey = fb.question.correctOption;
      if (key === correctKey) return a.choice === key ? "picked" : a.choice == null ? "blank" : "correct";
      if (key === a.choice) return "wrong";
      return "dim";
    }
    if (checking) return a.choice === key ? "selected" : "locked";
    return a.choice === key ? "selected" : "default";
  };
  // After marking, only the right answer and a wrong pick stay (E13, E14).
  const shown = fb ? q.options.filter((o) => o.key === fb.question.correctOption || o.key === a.choice) : q.options;
  const short = q.text.length <= 60 && !q.text.includes("\n");
  const progress = instant ? ((i + (fb ? 1 : 0)) / total) * 100 : (answeredCount / total) * 100;
  const last = i >= total - 1;

  async function pickRetry(choice: number) {
    setChecking(true);
    setCheckErr(null);
    try {
      const f = await d.check!(q.id, choice);
      setFeedback((p) => ({ ...p, [q.id]: f }));
    } catch (e) {
      setCheckErr((e as Error).message || "We could not check that answer. Try again.");
    } finally {
      setChecking(false);
    }
  }
  const questionBlock = (
    <>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[17px] text-ink3">Question {i + 1} of {total}</span>
        {a.flagged && !instant && <Tag tone="warn">Flagged</Tag>}
      </div>
      <h1 className={short ? "font-display text-[34px] leading-[1.12]" : "text-[22px] leading-snug font-bold"} style={{ textWrap: "pretty" }}>
        <MathText text={q.text} />
      </h1>
      {q.imageUrl && <Figure key={q.id} url={q.imageUrl} alt={q.imageAlt} bytes={q.imageBytes} />}
      <div className="flex flex-col gap-3" role="radiogroup" aria-label="Options">
        {shown.map((o) => {
          const n = q.options.indexOf(o);
          return <Option key={o.key} letter={LETTERS[n]} text={o.text} state={optionState(o.key)} onClick={fb ? undefined : () => pick(o.key)} disabled={checking} />;
        })}
      </div>
      {checkErr && <Banner tone="bad" icon="alert" action={<button type="button" className="font-bold" onClick={() => a.choice != null && pickRetry(a.choice)}>Retry</button>}>{checkErr}</Banner>}
      {!instant && a.choice != null && (
        <QuietButton className="self-center" onClick={() => update(q.id, { choice: null })}>Clear answer</QuietButton>
      )}
    </>
  );



  const flagButton = (
    <QuietButton icon="flag" onClick={() => update(q.id, { flagged: !a.flagged })}>
      <span aria-pressed={a.flagged}>{a.flagged ? "Flagged for later" : "Flag for later"}</span>
    </QuietButton>
  );
  const navButtons = (
    <div className="flex gap-3 lg:w-auto">
      <Button kind="secondary" full className="lg:w-auto lg:flex-none" disabled={i === 0} onClick={() => go(i - 1)}>Back</Button>
      {last ? (
        <Button full className="lg:w-auto lg:flex-none" onClick={() => setSubmitOpen(true)}>Submit {d.mode === "exam" ? "exam" : ""}</Button>
      ) : (
        <Button full className="lg:w-auto lg:flex-none" onClick={() => go(i + 1)}>Next question</Button>
      )}
    </div>
  );

  const explain = fb && (
    <Explain
      fb={fb}
      pickedLetter={pickedLetter}
      skipped={a.choice == null}
      onAsk={d.onAsk && online ? () => d.onAsk!(q.id, a.choice) : undefined}
      next={last ? { label: "Finish", onClick: () => doSubmit(false) } : { label: "Next question", onClick: () => go(i + 1) }}
    />
  );

  return (
    <Frame>
      {/* Desktop bar: name, progress, clock and Submit in one line. */}
      <div className="hidden border-b border-line lg:block">
        <div className="mx-auto flex h-[76px] max-w-[1200px] items-center gap-6 px-12">
          <button type="button" aria-label="Leave" onClick={leave} className="-ml-3 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised"><Icon name="close" size={24} /></button>
          <span className="max-w-[260px] truncate text-[16px] font-bold">{instant ? d.title : d.subtitle}</span>
          <div className="flex-1"><ProgressBar pct={progress} /></div>
          {left != null && <Clock left={left} />}
          {!instant && <Button kind="secondary" size="md" onClick={() => setSubmitOpen(true)}>Submit</Button>}
          {instant && <button type="button" aria-label="All questions" onClick={() => setNavOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised"><Icon name="grid" size={24} /></button>}
        </div>
      </div>

      {/* Phone header */}
      <div className="px-6 lg:hidden">
        <div className="flex h-16 items-center gap-2">
          <button type="button" aria-label="Leave" onClick={leave} className="-ml-3 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised"><Icon name="close" size={26} /></button>
          <span className="min-w-0 flex-1 truncate text-[18px] font-bold">{d.title}</span>
          {left != null && <Clock left={left} />}
          <button type="button" aria-label="All questions" onClick={() => setNavOpen(true)} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised"><Icon name="grid" size={26} /></button>
        </div>
        <ProgressBar pct={progress} />
      </div>

      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col lg:max-w-[1200px] lg:flex-row lg:items-start lg:gap-12 lg:px-12 lg:pt-10 lg:pb-16">
        <main className={`flex flex-col gap-5 px-6 pt-6 lg:min-w-0 lg:flex-1 lg:px-0 lg:pt-0 ${fb ? "pb-2" : "flex-1 pb-6"}`}>
          {low && phase === "answering" && (
            <Banner tone="warn" icon="stopwatch" title={`${Math.max(1, Math.ceil(left! / 60))} minute${Math.ceil(left! / 60) === 1 ? "" : "s"} left`}>We submit for you when it reaches zero.</Banner>
          )}
          {!online && !d.offline && <Banner icon="offline" title="No network">Your answers are saved on this phone. Keep going.</Banner>}
          {questionBlock}
          {!instant && (
            <>
              <div className="mt-auto flex flex-col items-center gap-4 pt-6 lg:hidden">
                {flagButton}
                <div className="w-full">{navButtons}</div>
              </div>
              <div className="hidden items-center justify-between pt-2 lg:flex">
                {flagButton}
                {navButtons}
              </div>
            </>
          )}
          {instant && !fb && <p className="pt-2 text-[15px] text-ink3">{checking ? "Checking" : "Pick an answer to see why."}</p>}
        </main>

        {/* Right column on desktop: the question grid, or the explanation in topic practice. */}
        {!instant && (
          <aside className="hidden w-[350px] flex-none flex-col gap-4 rounded-[24px] bg-raised p-5 lg:flex">
            <div className="flex items-center justify-between">
              <strong className="text-[16px]">All questions</strong>
              <span className="text-[14px] text-ink3">{unansweredNums.length} unanswered</span>
            </div>
            <Grid questions={d.questions} answers={answers} current={i} cols={6} onJump={go} showCurrent />
          </aside>
        )}
        {explain && <div className="flex flex-1 flex-col lg:w-[400px] lg:flex-none">{explain}</div>}
      </div>

      {/* E5 */}
      <Modal open={navOpen} onClose={() => setNavOpen(false)} label="All questions">
        <Navigator
          questions={d.questions}
          answers={answers}
          current={i}
          onJump={(n) => { go(n); setNavOpen(false); }}
          submit={instant ? undefined : () => { setNavOpen(false); setSubmitOpen(true); }}
          noun={noun(d.mode)}
        />
      </Modal>

      {/* E6 / E7 */}
      <Modal open={submitOpen} onClose={() => setSubmitOpen(false)} label="Submit">
        {unansweredNums.length ? (
          <>
            <ModalTitle>{unansweredNums.length === 1 ? "1 question is" : `${unansweredNums.length} questions are`} unanswered</ModalTitle>
            <ModalText>
              {d.negativeMark > 0 ? `A blank costs nothing. A wrong answer loses ${penaltyWords(d.negativeMark)}.` : "A blank scores nothing, so a guess can't hurt."}
              {left != null ? ` You have ${fmtClock(left)} left.` : ""}
            </ModalText>
            <div className="flex flex-col gap-2.5">
              <Button full onClick={() => { setSubmitOpen(false); go(unansweredNums[0] - 1); }}>Go back to them</Button>
              <Button kind="secondary" full onClick={() => doSubmit(false)}>Submit anyway</Button>
            </div>
          </>
        ) : (
          <>
            <ModalTitle>All {total} answered</ModalTitle>
            <ModalText>
              {left != null ? `You have ${fmtClock(left)} left. ` : ""}
              {flaggedNums.length ? `You can still check the ${flaggedNums.length} you flagged.` : "Once you submit, your answers are locked."}
            </ModalText>
            <div className="flex flex-col gap-2.5">
              <Button full onClick={() => doSubmit(false)}>Submit {d.mode === "exam" ? "exam" : ""}</Button>
              {flaggedNums.length ? (
                <Button kind="secondary" full onClick={() => { setSubmitOpen(false); go(flaggedNums[0] - 1); }}>Check flagged</Button>
              ) : (
                <Button kind="secondary" full onClick={() => setSubmitOpen(false)}>Check again</Button>
              )}
            </div>
          </>
        )}
      </Modal>

      {/* E8 */}
      <Modal open={leaveOpen} onClose={() => setLeaveOpen(false)} label="Leave">
        <ModalTitle>Leave the {d.mode === "exam" ? "exam" : d.mode === "quiz" ? "quiz" : "test"}?</ModalTitle>
        <ModalText>Your answers are saved. The timer keeps running, and we submit for you when it ends.</ModalText>
        <div className="flex flex-col gap-2.5">
          <Button full onClick={() => setLeaveOpen(false)}>Stay</Button>
          <Button kind="secondary" full onClick={d.onLeave}>Leave</Button>
        </div>
      </Modal>
    </Frame>
  );
}

/** The whole screen, without the app's tab bar or top bar: a session is its own space. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {children}
    </div>
  );
}

/** Close and a title, for the full-page states inside a session. */
export function SessionBar({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="flex h-16 items-center gap-2">
      <button type="button" aria-label="Close" onClick={onClose} className="-ml-3 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised"><Icon name="close" size={26} /></button>
      <span className="truncate text-[18px] font-bold">{title}</span>
    </header>
  );
}

function ProgressBar({ pct }: { pct: number }) {
  return (
    <span className="block h-2.5 w-full overflow-hidden rounded-full bg-raised2" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress">
      <span className="block h-full rounded-full bg-ink transition-[width] duration-200 ease-out" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </span>
  );
}

function Clock({ left }: { left: number }) {
  const mins = Math.floor(left / 60);
  return (
    <span className="flex items-center gap-2 text-[21px] font-bold tabular" role="timer" aria-label={`${mins} minute${mins === 1 ? "" : "s"} left`}>
      <Icon name="stopwatch" size={24} />
      {fmtClock(left)}
    </span>
  );
}

/** Numbered tiles: sky when answered, sun with a brown edge when flagged, outlined when open. */
function Grid({ questions, answers, current, onJump, cols, showCurrent, filter = "all" }: { questions: SessionQuestion[]; answers: Record<string, Answer>; current: number; onJump: (n: number) => void; cols: 6 | 7; showCurrent?: boolean; filter?: "all" | "open" | "flagged" }) {
  const tiles = questions.map((q, n) => ({ n, answered: answers[q.id]?.choice != null, flagged: !!answers[q.id]?.flagged }));
  const shown = tiles.filter((t) => (filter === "open" ? !t.answered : filter === "flagged" ? t.flagged : true));
  return (
    <div className={`grid gap-2 ${cols === 6 ? "grid-cols-6" : "grid-cols-7"}`}>
      {shown.map((t) => {
        const cur = showCurrent && t.n === current;
        const cls = cur
          ? "bg-chip text-on-chip"
          : t.flagged
            ? "border-2 border-flag-text bg-flag-tint text-flag-text"
            : t.answered
              ? "bg-sky text-navy"
              : "border-[1.5px] border-line bg-surface text-ink";
        return (
          <button
            key={t.n}
            type="button"
            onClick={() => onJump(t.n)}
            aria-label={`Question ${t.n + 1}${t.answered ? ", answered" : ", unanswered"}${t.flagged ? ", flagged" : ""}${t.n === current ? ", current" : ""}`}
            aria-current={t.n === current ? "step" : undefined}
            className={`flex aspect-square min-h-11 items-center justify-center rounded-[12px] text-[15px] font-bold tabular transition-colors duration-[120ms] ${cls}`}
          >
            {t.n + 1}
          </button>
        );
      })}
    </div>
  );
}

/** E5: every question at a glance, with filters, and Submit. */
function Navigator({ questions, answers, current, onJump, submit, noun: what }: { questions: SessionQuestion[]; answers: Record<string, Answer>; current: number; onJump: (n: number) => void; submit?: () => void; noun: string }) {
  const [filter, setFilter] = useState<"all" | "open" | "flagged">("all");
  const counts = useMemo(() => {
    const open = questions.filter((q) => answers[q.id]?.choice == null).length;
    const flagged = questions.filter((q) => answers[q.id]?.flagged).length;
    return { open, flagged };
  }, [questions, answers]);
  return (
    <>
      <ModalTitle>All questions</ModalTitle>
      <div className="no-scrollbar -mt-1 flex gap-2 overflow-x-auto" role="group" aria-label="Show">
        <Pill on={filter === "all"} onClick={() => setFilter("all")}>All {questions.length}</Pill>
        <Pill on={filter === "open"} onClick={() => setFilter("open")}>{counts.open} unanswered</Pill>
        <Pill on={filter === "flagged"} onClick={() => setFilter("flagged")}>{counts.flagged} flagged</Pill>
      </div>
      <Grid questions={questions} answers={answers} current={current} onJump={onJump} cols={7} filter={filter} />
      <div className="flex flex-wrap items-center gap-2 text-[14px] font-bold" aria-hidden>
        <span className="rounded-[8px] bg-sky px-2.5 py-1 text-navy">Answered</span>
        <span className="rounded-[8px] bg-flag-tint px-2.5 py-1 text-flag-text">Flagged</span>
        <span className="px-2.5 py-1 text-ink3">Unanswered</span>
      </div>
      {submit && <Button full onClick={submit}>Submit {what === "answers" ? "" : what}</Button>}
    </>
  );
}

/**
 * E13 / E14: the explanation on a sky panel. Phones: it fills the rest of the screen; desktop:
 * a card in the right column. Sky and navy stay the same in dark mode.
 */
function Explain({ fb, pickedLetter, skipped, onAsk, next }: { fb: Feedback; pickedLetter: string | null; skipped: boolean; onAsk?: () => void; next: { label: string; onClick: () => void } }) {
  const q = fb.question;
  const right = LETTERS[q.correctOption ?? 0];
  const heading = fb.correct ? "That's right" : skipped || !pickedLetter ? `Why it is ${right}` : `Why isn't it ${pickedLetter}?`;
  const body = !fb.correct && q.trap ? q.trap : q.explanation;
  return (
    <section className="mt-4 flex flex-1 flex-col gap-4 rounded-t-[32px] bg-sky px-6 pt-8 text-navy lg:mt-0 lg:flex-none lg:rounded-[28px] lg:px-7 lg:pt-7 lg:pb-7" style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }} aria-live="polite">
      <h2 className="font-display text-[34px] leading-tight lg:text-[30px]">{heading}</h2>
      {body && <p className="text-[18px] leading-relaxed"><MathText text={body} /></p>}
      {!fb.correct && q.trap && q.explanation && <p className="text-[16px] leading-relaxed"><MathText text={q.explanation} /></p>}
      {q.workedSteps?.map((s, n) => (
        <p key={n} className="font-display text-[30px] leading-tight lg:text-[28px]"><MathText text={s} /></p>
      ))}
      {!q.answerVerified && <p className="text-[15px]">A tutor has not checked this one yet. It stays out of exams until they do.</p>}
      {fb.xp > 0 && <span className="text-[15px] font-bold">+{fb.xp} XP</span>}
      <div className="mt-auto flex flex-col items-center gap-3 pt-6">
        {onAsk && (
          <button type="button" onClick={onAsk} className="inline-flex min-h-11 items-center gap-2 rounded-[12px] px-4 text-[17px] font-bold hover:bg-white/30">
            <Icon name="chat" size={22} />Ask a follow-up
          </button>
        )}
        <NavyButton onClick={next.onClick}>{next.label}</NavyButton>
      </div>
    </section>
  );
}

/** E3 / E4: diagrams wait for a tap under Data saver, then open full screen to zoom. */
function Figure({ url, alt, bytes }: { url: string; alt: string | null; bytes: number | null }) {
  const [load, setLoad] = useState(() => !dataSaverOn());
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(false);
  if (!load || failed) {
    return (
      <button type="button" onClick={() => { setFailed(false); setLoad(true); }} className="flex flex-col items-center justify-center gap-2 rounded-[24px] bg-raised px-6 py-8 text-center hover:bg-raised2">
        <Icon name="download" size={26} />
        <strong className="text-[18px]">{failed ? "The diagram did not load. Tap to try again" : "Tap to load the diagram"}</strong>
        {!failed && <span className="text-[15px] text-ink2">{bytes ? `${plural(Math.max(1, Math.round(bytes / 1024)), "KB", "KB")}. ` : ""}Data saver is on.</span>}
      </button>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setZoom(true)} className="flex flex-col items-center gap-3 rounded-[24px] bg-raised px-5 py-6" aria-label="Open the diagram full screen">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={alt ?? "Diagram for this question"} onError={() => setFailed(true)} className="max-h-[220px] w-auto rounded-[8px] bg-white mix-blend-multiply dark:mix-blend-normal" />
        {alt && <strong className="text-[16px]">{alt}</strong>}
      </button>
      {zoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-black/90 p-4" onClick={() => setZoom(false)} role="dialog" aria-label="Diagram">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={alt ?? ""} className="max-w-none touch-pinch-zoom bg-white" style={{ width: "min(200%, 1200px)" }} />
        </div>
      )}
    </>
  );
}
