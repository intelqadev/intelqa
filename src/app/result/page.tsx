"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useApi } from "@/lib/use-api";
import { odb, type CourseBundle, type OfflineAttempt } from "@/lib/offline";
import { bundleQuestions, gradeLocally } from "@/lib/grade-local";
import { useInstall } from "@/lib/install";
import { startOffline, startOnline } from "@/lib/start";
import type { Board, GradeResult, Home } from "@/lib/types";
import { Gate } from "@/components/gate";
import { KeyedBySearch } from "@/components/keyed";
import { Banner, Bar, Skeleton, fmtClock } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon, type Glyph } from "@/components/ui/icon";
import { Mark } from "@/components/ui/logo";
import { DailyResult } from "@/components/practice/daily";
import { AppFrame, BackBar, LevelRing, Modal, ModalText, ModalTitle, NavyButton, QuietButton, Ring, StatePage, ordinal, plural } from "@/components/practice/ui";
import { resultTitle, type ResultMore } from "@/components/practice/titles";
import { BADGES, MODES, levelFor } from "@/shared/game";

export default function ResultPage() {
  return (
    <Gate>
      <Suspense>
        <KeyedBySearch>
          <Router />
        </KeyedBySearch>
      </Suspense>
    </Gate>
  );
}

function Router() {
  const sp = useSearchParams();
  const c = sp.get("c");
  return c ? <OfflineResult clientId={c} /> : <OnlineResult id={sp.get("id") ?? ""} />;
}

const num = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

function penaltyEach(neg: number) {
  return neg === 0.25 ? "a quarter each" : neg === 0.5 ? "half a mark each" : neg === 1 ? "a mark each" : `${num(neg)} each`;
}

async function share(text: string) {
  const msg = `${text} ${window.location.origin}`;
  if (navigator.share) await navigator.share({ text: msg }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
}

type Topic = { topicId: string | null; name: string; correct: number; total: number };

/** Weakest first; ties go to the topic with more questions, since it costs more marks. */
function weakestFirst(list: Topic[]) {
  return [...list].filter((t) => t.total > 0).sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total);
}

function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-[10px] bg-raised px-3 py-1.5 text-[15px] font-bold tabular">{children}</span>;
}

/**
 * F1–F5 body. Phones: one column with actions at the bottom. Desktop: the ring and main actions
 * on the left, the title, notes and every topic with bars on the right.
 */
function ResultBody({
  title,
  onClose,
  shareText,
  ring,
  chips,
  notes,
  minus,
  rankLine,
  topics,
  topicsHidden,
  practise,
  reviewHref,
  reviewCount,
  extra,
}: {
  title: string;
  onClose: () => void;
  shareText: string;
  ring: { right: number; wrong: number; total: number; value: string; max: number };
  chips: ReactNode;
  notes?: ReactNode;
  minus?: { right: number; wrong: number; blank: number; neg: number; score: string; max: number } | null;
  rankLine?: ReactNode;
  topics: Topic[];
  topicsHidden?: number;
  practise?: { name: string; busy: boolean; go: () => void } | null;
  reviewHref: string;
  reviewCount: number;
  extra?: ReactNode;
}) {
  const weak = topics.filter((t) => t.correct < t.total).slice(0, 3);
  const review = `Review all ${plural(reviewCount, "answer")}`;
  const primary = practise ? (
    <Button full loading={practise.busy} onClick={practise.go}>Practise {practise.name}</Button>
  ) : (
    <ButtonLink href={reviewHref} full>{review}</ButtonLink>
  );
  return (
    <>
      <BackBar
        lead="close"
        onBack={onClose}
        title={<span className="lg:hidden">{title}</span>}
        right={
          <button type="button" aria-label="Share your score" onClick={() => share(shareText)} className="-mr-3 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised">
            <Icon name="share" size={26} />
          </button>
        }
      />
      <div className="flex flex-1 flex-col gap-6 pb-6 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-x-24 lg:pb-0">
        <section className="flex flex-col gap-5 lg:sticky lg:top-6">
          {notes && <div className="flex flex-col gap-3 lg:hidden">{notes}</div>}
          <div className="w-full max-w-[290px] self-center lg:max-w-[320px]">
            <Ring right={ring.right} wrong={ring.wrong} total={ring.total} value={ring.value} sub={`out of ${num(ring.max)}`} />
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">{chips}</div>
          <div className="hidden flex-col gap-3 lg:flex">
            {primary}
            {practise && <ButtonLink href={reviewHref} kind="secondary" full>{review}</ButtonLink>}
          </div>
        </section>

        <section className="flex flex-col gap-6">
          <h1 className="hidden font-display text-[40px] leading-tight lg:block">{title}</h1>
          {notes && <div className="hidden flex-col gap-3 lg:flex">{notes}</div>}
          {minus && (
            <dl className="flex flex-col gap-2 rounded-[20px] bg-raised px-5 py-4 text-[17px]">
              <Line label={`${num(minus.right)} right`} value={`+${num(minus.right)}`} />
              <Line label={`${num(minus.wrong)} wrong, ${penaltyEach(minus.neg)}`} value={minus.wrong ? `−${num(minus.wrong * minus.neg)}` : "0"} />
              <Line label={`${num(minus.blank)} left blank`} value="0" />
              <div className="mt-2 flex justify-between border-t border-line pt-3 font-bold">
                <dt>Your score</dt>
                <dd className="tabular">{minus.score} of {num(minus.max)}</dd>
              </div>
            </dl>
          )}
          {rankLine && <Banner icon="board">{rankLine}</Banner>}

          {weak.length > 0 && (
            <div className="flex flex-col lg:hidden">
              <h2 className="pb-2 text-[22px] font-bold">Your weakest topics</h2>
              {weak.map((t) => (
                <div key={t.name} className="flex items-center justify-between gap-4 border-b border-line py-3.5 text-[17px] last:border-0">
                  <span className="min-w-0 truncate">{t.name}</span>
                  <strong className="flex-none tabular">{t.correct} of {t.total}</strong>
                </div>
              ))}
            </div>
          )}
          {topics.length > 0 && (
            <div className="hidden flex-col gap-5 lg:flex">
              <h2 className="text-[20px] font-bold">By topic, weakest first</h2>
              {topics.map((t) => (
                <div key={t.name} className="flex flex-col gap-2.5">
                  <div className="flex justify-between gap-4 text-[17px]">
                    <span>{t.name}</span>
                    <strong className="tabular">{t.correct} of {t.total}</strong>
                  </div>
                  <Bar pct={(t.correct / t.total) * 100} />
                </div>
              ))}
            </div>
          )}

          {!!topicsHidden && (
            <div className="flex flex-col gap-3 rounded-[20px] bg-sky p-5 text-navy">
              <strong className="flex items-center gap-3 text-[18px]"><Icon name="gem" size={24} />{plural(topicsHidden, "more topic")}</strong>
              <span className="text-[15px] leading-relaxed">See every topic and every explanation with Premium.</span>
              <NavyButton href="/me/premium">See Premium</NavyButton>
            </div>
          )}
          {extra}
        </section>
      </div>
      <div className="flex flex-col gap-3 pb-6 lg:hidden">
        {practise && <QuietButton href={reviewHref}>{review}</QuietButton>}
        {primary}
      </div>
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd className="font-bold tabular">{value}</dd>
    </div>
  );
}

/* ---------- Online ---------- */

function OnlineResult({ id }: { id: string }) {
  const { data, error, reload } = useApi<ResultMore>(`/attempts/${id}/result`);
  const router = useRouter();
  const [grade] = useState<GradeResult | null>(() => {
    try {
      const g = sessionStorage.getItem(`iq-grade-${id}`);
      return g ? JSON.parse(g) : null;
    } catch {
      return null;
    }
  });
  const [stage, setStage] = useState<"perfect" | "level" | "result">("perfect");
  const [busy, setBusy] = useState(false);
  const [badgeOpen, setBadgeOpen] = useState(true);
  const install = useInstall();
  const [installOpen, setInstallOpen] = useState(false);

  const r = data;
  const newBadge = grade?.newBadges?.[0] ? BADGES.find((b) => b.key === grade.newBadges[0]) ?? null : null;
  const perfect = !!r && r.percent === 100 && r.maxScore >= 10;
  const lvBefore = grade ? levelFor(grade.xpBefore) : null;
  const lvAfter = grade ? levelFor(grade.totalXp) : null;
  const levelUp = !!lvBefore && !!lvAfter && lvAfter.n > lvBefore.n;
  const showStage = stage === "perfect" && !perfect ? (levelUp ? "level" : "result") : stage === "level" && !levelUp ? "result" : stage;
  // The perfect-score screen already shows its badge.
  const badgeModal = showStage === "result" && !!newBadge && badgeOpen && !perfect;

  useEffect(() => {
    if (r && install.offer && showStage === "result" && !badgeModal) {
      const t = setTimeout(() => setInstallOpen(true), 1200);
      return () => clearTimeout(t);
    }
  }, [r, install.offer, showStage, badgeModal]);

  if (error && !r) {
    return (
      <AppFrame narrow>
        <StatePage
          head={<BackBar lead="close" href="/home" />}
          glyph="alert"
          title="Your result did not load"
          actions={
            <>
              <Button full className="lg:w-auto lg:flex-none" onClick={reload}>Try again</Button>
              <QuietButton href="/home">Go to Home</QuietButton>
            </>
          }
        >
          Your answers are saved. Check your connection and try again.
        </StatePage>
      </AppFrame>
    );
  }
  if (!r) return <ResultSkeleton />;

  if (r.mode === "daily") return <DailyView r={r} />;

  const title = resultTitle(r);

  // F7
  if (showStage === "perfect") {
    return (
      <div className="fixed inset-0 z-30 flex flex-col overflow-y-auto bg-sky text-navy motion-safe:animate-[page-in_220ms_ease-out]">
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-6 pt-16 pb-6 lg:justify-center lg:pt-6">
          <main className="flex flex-1 flex-col justify-center gap-5 lg:flex-none">
            <span className="text-[17px] font-bold">{title}</span>
            <strong className="font-display text-[96px] leading-[0.95] tabular lg:text-[112px]">{num(r.score)} of {num(r.maxScore)}</strong>
            <span className="text-[22px] font-bold">Every one, in {fmtClock(r.timeTakenSec)}.</span>
            {newBadge && (
              <span className="flex items-center gap-4 pt-4">
                <span className="flex h-[72px] w-[72px] flex-none items-center justify-center rounded-full bg-coral/70"><Icon name={newBadge.glyph as Glyph} size={36} /></span>
                <span className="flex flex-col">
                  <strong className="text-[19px]">{newBadge.name}</strong>
                  <span className="text-[15px]">New badge</span>
                </span>
              </span>
            )}
          </main>
          <div className="flex flex-col gap-3 pt-10">
            <button type="button" onClick={() => setStage(levelUp ? "level" : "result")} className="min-h-11 rounded-[12px] text-[17px] font-bold hover:bg-navy/10">See my result</button>
            <NavyButton onClick={() => share(`I got ${num(r.score)} of ${num(r.maxScore)} on ${r.course.code}. Every one.`)}>Share on WhatsApp</NavyButton>
          </div>
        </div>
      </div>
    );
  }

  // F6
  if (showStage === "level" && lvAfter) {
    const span = lvAfter.next ? lvAfter.next.xp - lvAfter.xp : 1;
    const progress = lvAfter.next ? (grade!.totalXp - lvAfter.xp) / span : 1;
    return (
      <div className="fixed inset-0 z-30 flex flex-col overflow-y-auto bg-navy text-white motion-safe:animate-[page-in_220ms_ease-out]">
        <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col px-6 pt-16 pb-6 lg:justify-center lg:pt-6">
          <main className="flex flex-1 flex-col justify-center gap-4 lg:flex-none">
            <span className="self-center pb-8"><LevelRing level={lvAfter.n} progress={Math.max(0.1, progress)} size={232} numberSize={120} /></span>
            <strong className="font-display text-[44px] leading-[1.05]" style={{ textWrap: "balance" }}>{lvAfter.name}</strong>
            <span className="text-[19px] text-white/75">Level {lvAfter.n}. You passed {lvAfter.xp.toLocaleString()} points.</span>
          </main>
          <div className="flex flex-col gap-3 pt-10">
            <button type="button" onClick={() => setStage("result")} className="min-h-11 rounded-[12px] text-[17px] font-bold hover:bg-white/10">Keep going</button>
            <button
              type="button"
              onClick={() => share(`I just reached level ${lvAfter.n}, ${lvAfter.name}, on IntelQA.`)}
              className="inline-flex h-[52px] items-center justify-center rounded-[14px] bg-sky px-6 text-[16px] font-bold text-navy transition-colors duration-[120ms] hover:bg-[#a6dcff]"
            >
              Share my level
            </button>
          </div>
        </div>
      </div>
    );
  }

  const topics = weakestFirst(r.breakdown);
  const weakest = topics.find((t) => t.topicId && t.correct < t.total) ?? null;
  const missed = r.wrong + r.skipped;
  const ranked = MODES[r.mode]?.ranked;
  const moved = grade?.rank?.before && grade.rank.after ? grade.rank.before - grade.rank.after : null;
  const total = r.correct + r.wrong + r.skipped;

  async function practise(topicId: string) {
    setBusy(true);
    try {
      router.push(await startOnline({ mode: "topic", topicId }));
    } catch {
      setBusy(false);
    }
  }

  const notes = (
    <>
      {r.flagged && r.reviewStatus === "pending" && (
        <Banner tone="warn" icon="stopwatch" title="We are checking your rank">This was very fast, so a person is looking at it. Your XP is already added.</Banner>
      )}
      {r.offline && <Banner icon="offline" title="Taken offline">Offline tests do not change your rank.</Banner>}
      {r.autoSubmitted && <Banner icon="stopwatch">Time ran out, so we submitted what you had. Blanks count as skipped.</Banner>}
    </>
  );
  const hasNotes = (r.flagged && r.reviewStatus === "pending") || r.offline || r.autoSubmitted;

  let rankLine: ReactNode = null;
  if (ranked && !r.flagged && !r.offline) {
    if (r.rank) {
      rankLine = moved && moved > 0
        ? `You moved up ${plural(moved, "place")} to ${ordinal(r.rank.position)} in ${r.course.code}.`
        : `You are ${ordinal(r.rank.position)} of ${r.rank.total.toLocaleString()} in ${r.course.code}.`;
    } else {
      const left = Math.max(1, 3 - r.rankedAttempts);
      rankLine = `${plural(left, "more test")} to get ranked in ${r.course.code}.`;
    }
  }

  return (
    <AppFrame>
      <ResultBody
        title={title}
        onClose={() => router.push("/home")}
        shareText={`I got ${num(r.score)} of ${num(r.maxScore)} on ${r.course.code}. Think you can beat me?`}
        ring={{ right: r.correct, wrong: r.wrong, total, value: num(r.score), max: r.maxScore }}
        chips={
          <>
            <Chip>{fmtClock(r.timeTakenSec)} taken</Chip>
            <Chip>+{r.xpEarned.toLocaleString()} XP</Chip>
            {grade && grade.xp.multiplier > 1 && <Chip>{grade.xp.multiplier}× streak</Chip>}
          </>
        }
        notes={hasNotes ? notes : null}
        minus={r.negativeMark > 0 ? { right: r.correct, wrong: r.wrong, blank: r.skipped, neg: r.negativeMark, score: num(r.score), max: r.maxScore } : null}
        rankLine={rankLine}
        topics={topics}
        topicsHidden={r.topicsHidden}
        practise={weakest ? { name: weakest.name, busy, go: () => practise(weakest.topicId!) } : null}
        reviewHref={`/review?id=${id}${missed ? "" : "&filter=all"}`}
        reviewCount={total}
        extra={
          <div className="flex flex-col gap-3">
            {r.paperId && (r.mode === "exam" || r.mode === "challenge") && <ChallengeButton paperId={r.paperId} />}
            {r.mode === "quiz" && r.quizId && <ButtonLink href={`/quiz?id=${r.quizId}`} kind="secondary" full>Sit this quiz again</ButtonLink>}
          </div>
        }
      />

      {/* F8 */}
      {newBadge && (
        <Modal open={badgeModal} onClose={() => setBadgeOpen(false)} label={`New badge: ${newBadge.name}`}>
          <span className="flex h-28 w-28 items-center justify-center rounded-full bg-sun text-navy"><Icon name={newBadge.glyph as Glyph} size={52} /></span>
          <ModalTitle>{newBadge.name}</ModalTitle>
          <ModalText>{BADGE_LINES[newBadge.key] ?? `${newBadge.sub}.`}</ModalText>
          <div className="flex flex-col gap-2.5">
            <Button full onClick={() => setBadgeOpen(false)}>Keep going</Button>
            <QuietButton href="/me/badges">See all badges</QuietButton>
          </div>
        </Modal>
      )}
      <InstallModal open={installOpen} onClose={() => { install.later(); setInstallOpen(false); }} ios={install.ios} onInstall={async () => { await install.install(); setInstallOpen(false); }} />
    </AppFrame>
  );
}

const BADGE_LINES: Record<string, string> = {
  week_one: "Seven days in a row. You also earned a streak freeze.",
  month_mode: "Thirty days in a row.",
  clean_sheet: "Your first perfect score.",
  first_blood: "Your first full exam, done.",
};

/** D11 for a daily challenge that was just finished. */
function DailyView({ r }: { r: ResultMore }) {
  const router = useRouter();
  const { data: board } = useApi<Board>(`/leaderboard?board=daily&course=${r.course.id}`);
  const { data: home } = useApi<Home>("/me/home");
  return (
    <AppFrame narrow>
      <DailyResult
        score={r.correct}
        wrong={r.wrong}
        total={r.correct + r.wrong + r.skipped}
        rank={board?.me?.rank ?? null}
        players={board?.total ?? null}
        seconds={r.timeTakenSec}
        resetsAt={board?.resetsAt ?? home?.daily?.resetsAt ?? null}
        reviewHref={`/review?id=${r.id}&filter=all`}
        onClose={() => router.push("/home")}
      />
    </AppFrame>
  );
}

/** H9 makes the link (it carries your best score on this paper, so the friend knows the target). */
function ChallengeButton({ paperId }: { paperId: string }) {
  return <ButtonLink href={`/c/new?paper=${paperId}`} kind="secondary" icon="users" full>Challenge a friend</ButtonLink>;
}

/** F9 (Android and desktop) and F10 (iPhone, where Safari has no install prompt). */
function InstallModal({ open, onClose, ios, onInstall }: { open: boolean; onClose: () => void; ios: boolean; onInstall: () => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Put IntelQA on your home screen">
      <span className="flex h-[72px] w-[72px] items-center justify-center rounded-[20px] bg-sky"><Mark size={30} variant="navy" /></span>
      <ModalTitle>Put IntelQA on your home screen</ModalTitle>
      {ios ? (
        <>
          <ModalText>On iPhone this is the only way to get streak reminders.</ModalText>
          <ol className="flex flex-col">
            {([["Tap Share in Safari", "share"], ["Tap Add to Home Screen", "plus"], ["Tap Add", null]] as const).map(([text, glyph], n) => (
              <li key={text} className="flex items-center gap-4 border-b border-line py-3 last:border-0">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-sky text-[15px] font-bold text-navy">{n + 1}</span>
                <strong className="flex-1 text-[17px]">{text}</strong>
                {glyph && <Icon name={glyph} size={24} />}
              </li>
            ))}
          </ol>
          <Button full onClick={onClose}>Got it</Button>
        </>
      ) : (
        <>
          <ModalText>It opens faster and works with no data. Nothing to download from a store.</ModalText>
          <div className="flex flex-col gap-2.5">
            <Button full onClick={onInstall}>Add it</Button>
            <QuietButton onClick={onClose}>Not now</QuietButton>
          </div>
        </>
      )}
    </Modal>
  );
}

function ResultSkeleton() {
  return (
    <AppFrame>
      <div className="flex h-16 items-center"><Skeleton className="h-6 w-48" /></div>
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-x-24" aria-busy="true" aria-label="Loading your result">
        <div className="flex flex-col items-center gap-5">
          <Skeleton className="aspect-square w-full max-w-[290px] rounded-full" />
          <Skeleton className="h-9 w-64" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-6 w-48" />
          {[0, 1, 2].map((n) => <Skeleton key={n} className="h-10 w-full" />)}
        </div>
      </div>
    </AppFrame>
  );
}

/* ---------- Offline (F4) ---------- */

/** Finished offline: provisional score from the downloaded key, sent later. */
function OfflineResult({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [a, setA] = useState<OfflineAttempt | null>(null);
  const [bundle, setBundle] = useState<CourseBundle | null>(null);
  const [g, setG] = useState<ReturnType<typeof gradeLocally> | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const row = await odb().offlineAttempts.get(clientId);
      if (!row) return setMissing(true);
      const { map, bundle } = await bundleQuestions(row.courseId);
      // Topic counts from the downloaded course, same as the server's breakdown.
      const names = new Map((bundle?.data.topics ?? []).map((t) => [t.id, t.name]));
      const by = new Map<string, Topic>();
      for (const qid of row.questionIds) {
        const q = map.get(qid);
        if (!q?.topicId || !names.has(q.topicId)) continue;
        const t = by.get(q.topicId) ?? { topicId: q.topicId, name: names.get(q.topicId)!, correct: 0, total: 0 };
        t.total++;
        if (row.answers[qid]?.choice != null && row.answers[qid].choice === q.correctOption) t.correct++;
        by.set(q.topicId, t);
      }
      setTopics(weakestFirst([...by.values()]));
      setBundle(bundle ?? null);
      setA(row);
      setG(gradeLocally(row, map));
    })();
  }, [clientId]);

  if (missing) {
    return (
      <AppFrame narrow>
        <StatePage head={<BackBar lead="close" href="/home" />} glyph="alert" title="This result is not on this phone" actions={<ButtonLink href="/home" full className="lg:w-auto lg:flex-none">Go to Home</ButtonLink>}>
          It may have been cleared with the browser&apos;s data. If it was sent, it is in your history.
        </StatePage>
      </AppFrame>
    );
  }
  if (!a || !g) return <ResultSkeleton />;

  const weakest = topics.find((t) => t.topicId && t.correct < t.total) ?? null;
  const total = a.questionIds.length;
  const title = a.title.replace(" · ", ", ");

  async function practise(topicId: string) {
    if (!bundle) return;
    setBusy(true);
    try {
      router.push(await startOffline(bundle, { mode: "topic", topicId }));
    } catch {
      setBusy(false);
    }
  }

  return (
    <AppFrame>
      <ResultBody
        title={title}
        onClose={() => router.push("/home")}
        shareText={`I got ${num(g.score)} of ${num(g.maxScore)} on ${a.courseCode}.`}
        ring={{ right: g.correct, wrong: g.wrong, total, value: num(g.score), max: g.maxScore }}
        chips={
          <>
            {a.timeTakenSec != null && <Chip>{fmtClock(a.timeTakenSec)} taken</Chip>}
            <Chip>{a.synced ? "XP added" : "XP added later"}</Chip>
          </>
        }
        notes={
          a.synced ? (
            <Banner tone="ok" icon="check" title="Sent">Your XP has been added. Offline tests do not change your rank.</Banner>
          ) : (
            <Banner icon="offline" title="Provisional score">Scored on this phone. It will send when you are online. Offline tests do not change your rank.</Banner>
          )
        }
        minus={a.negativeMark > 0 ? { right: g.correct, wrong: g.wrong, blank: g.skipped, neg: a.negativeMark, score: num(g.score), max: g.maxScore } : null}
        topics={topics}
        practise={weakest && bundle ? { name: weakest.name, busy, go: () => practise(weakest.topicId!) } : null}
        reviewHref={`/review?c=${clientId}`}
        reviewCount={total}
      />
    </AppFrame>
  );
}
