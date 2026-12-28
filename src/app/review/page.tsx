"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { odb, useAskLater } from "@/lib/offline";
import { bundleQuestions } from "@/lib/grade-local";
import { startOnline } from "@/lib/start";
import { askForPremium } from "@/lib/premium";
import type { ReviewItem } from "@/lib/types";
import { Gate } from "@/components/gate";
import { KeyedBySearch } from "@/components/keyed";
import { Banner, Pill, Skeleton, Tag } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Option, type OptionState } from "@/components/ui/option";
import { MathText } from "@/components/ui/math-text";
import { AppFrame, BackBar, IconTile, ListRow, Modal, ModalText, ModalTitle, NavyButton, QuietButton, StatePage } from "@/components/practice/ui";
import { resultTitle, type ResultMore } from "@/components/practice/titles";
import { LETTERS } from "@/shared/game";

type Filter = "missed" | "all" | "flagged";

export default function ReviewPage() {
  return (
    <Gate>
      <Suspense>
        <KeyedBySearch>
          <Review />
        </KeyedBySearch>
      </Suspense>
    </Gate>
  );
}

/** Loads review items online, or builds them from the downloaded course for offline sessions. */
function useItems(id: string | null, clientId: string | null) {
  const online = useApi<{ total: number; locked?: boolean; items: ReviewItem[] }>(id ? `/attempts/${id}/review?filter=all` : null);
  const result = useApi<ResultMore>(id ? `/attempts/${id}/result` : null);
  const [offline, setOffline] = useState<{ total: number; items: ReviewItem[] } | null>(null);
  const [offlineTitle, setOfflineTitle] = useState("");
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (!clientId) return;
    (async () => {
      const a = await odb().offlineAttempts.get(clientId);
      if (!a) return setMissing(true);
      const { map, bundle } = await bundleQuestions(a.courseId);
      const topics = new Map((bundle?.data.topics ?? []).map((t) => [t.id, t.name]));
      setOfflineTitle(a.title.replace(" · ", ", "));
      setOffline({
        total: a.questionIds.length,
        items: a.questionIds.filter((q) => map.has(q)).map((qid, n) => {
          const q = map.get(qid)!;
          const chosen = a.answers[qid]?.choice ?? null;
          return { number: n + 1, chosen, correct: chosen != null && chosen === q.correctOption, flagged: !!a.answers[qid]?.flagged, bookmarked: false, topicName: q.topicId ? topics.get(q.topicId) ?? null : null, question: q };
        }),
      });
    })();
  }, [clientId]);
  return {
    data: clientId ? offline : online.data,
    error: clientId ? (missing ? "missing" : null) : online.error ? "error" : null,
    reload: online.reload,
    locked: !clientId && !!online.data?.locked,
    title: clientId ? offlineTitle : result.data ? resultTitle(result.data) : "",
    code: clientId ? offlineTitle.split(",")[0] : result.data?.course.code ?? "",
  };
}

function Review() {
  const sp = useSearchParams();
  const id = sp.get("id");
  const clientId = sp.get("c");
  const router = useRouter();
  const { data, error, reload, locked, title, code } = useItems(id, clientId);
  const [filter, setFilter] = useState<Filter>((sp.get("filter") as Filter) || "missed");
  const [open, setOpen] = useState<number | null>(null);
  // Bookmarks changed in this visit, so going back and forth keeps them.
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  // Questions saved for Ask while offline get bookmarked here once the phone reconnects.
  useAskLater();
  const back = () => router.push(clientId ? `/result?c=${clientId}` : `/result?id=${id}`);

  if (error && !data) {
    const gone = error === "missing";
    return (
      <AppFrame narrow>
        <StatePage
          head={<BackBar onBack={back} />}
          glyph="alert"
          title={gone ? "These answers are not on this phone" : "Your answers did not load"}
          actions={
            gone ? (
              <QuietButton href="/home">Go to Home</QuietButton>
            ) : (
              <>
                <Button full className="lg:w-auto lg:flex-none" onClick={reload}>Try again</Button>
                <QuietButton onClick={back}>Back to your result</QuietButton>
              </>
            )
          }
        >
          {gone ? "They may have been cleared with the browser's data." : "Check your connection and try again. Nothing is lost."}
        </StatePage>
      </AppFrame>
    );
  }
  if (!data) {
    return (
      <AppFrame narrow>
        <div className="flex h-16 items-center"><Skeleton className="h-6 w-48" /></div>
        <Skeleton className="h-12 w-40" />
        <div className="flex flex-col gap-4 pt-6" aria-busy="true" aria-label="Loading your answers">
          {[0, 1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-16 w-full" />)}
        </div>
      </AppFrame>
    );
  }

  const all = data.items;
  const list = all.filter((i) => (filter === "all" ? true : filter === "flagged" ? i.flagged : !i.correct));
  const missedCount = all.filter((i) => !i.correct).length;

  if (open != null && list[open]) {
    const item = list[open];
    return (
      <Detail
        key={item.question.id}
        it={{ ...item, bookmarked: marks[item.question.id] ?? item.bookmarked }}
        code={code}
        isLast={open >= list.length - 1}
        offline={!!clientId}
        locked={locked}
        onNext={() => setOpen(open < list.length - 1 ? open + 1 : null)}
        onBack={() => setOpen(null)}
        onBookmark={(on) => setMarks((m) => ({ ...m, [item.question.id]: on }))}
      />
    );
  }

  return (
    <AppFrame narrow>
      <BackBar title={title} onBack={back} />
      <h1 className="pt-2 pb-6 font-display text-[48px] leading-none lg:pt-0">Review</h1>
      <div className="no-scrollbar -mx-6 flex gap-2.5 overflow-x-auto px-6 pb-4 lg:mx-0 lg:px-0" aria-label="Which answers">
        <Pill on={filter === "missed"} onClick={() => setFilter("missed")}>Wrong and skipped, {missedCount}</Pill>
        <Pill on={filter === "all"} onClick={() => setFilter("all")}>All</Pill>
        <Pill on={filter === "flagged"} onClick={() => setFilter("flagged")}>Flagged</Pill>
      </div>
      {list.length === 0 ? (
        <StatePage
          glyph={filter === "flagged" ? "flag" : "check"}
          title={filter === "missed" ? "No wrong answers" : filter === "flagged" ? "Nothing flagged" : "No answers here"}
          actions={filter !== "all" ? <Button kind="secondary" full className="lg:w-auto lg:flex-none" onClick={() => setFilter("all")}>See all answers</Button> : undefined}
        >
          {filter === "missed"
            ? `You got all ${data.total} right. You can still read through them.`
            : filter === "flagged"
              ? "You did not flag any questions in this one."
              : "The questions in this were taken down."}
        </StatePage>
      ) : (
        <ul className="flex flex-col pb-8">
          {list.map((it, n) => {
            const key = it.question.correctOption;
            const answer = key != null ? LETTERS[key] : "not set";
            const sub = it.correct ? `You picked ${answer}. Right` : it.chosen == null ? `Skipped. Answer ${answer}` : `You picked ${LETTERS[it.chosen]}. Answer ${answer}`;
            return (
              <li key={it.question.id} className="border-b border-line last:border-0">
                <ListRow
                  tile={<span className="flex h-12 w-12 flex-none items-center justify-center rounded-[12px] bg-raised text-[17px] font-bold tabular">{it.number}</span>}
                  title={<span className="line-clamp-1">{it.question.text.replace(/\$/g, "")}</span>}
                  sub={sub}
                  onClick={() => setOpen(n)}
                  chevron
                  label={`Question ${it.number}. ${sub}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </AppFrame>
  );
}

const PANEL = "-mx-6 mt-6 flex flex-1 flex-col gap-4 rounded-t-[32px] bg-sky px-6 pt-8 text-navy lg:mx-0 lg:mt-0 lg:flex-none lg:rounded-[28px] lg:p-7";
const ON_SKY = "-ml-2 inline-flex min-h-11 items-center gap-3 self-start rounded-[12px] px-2 text-[16px] font-bold hover:bg-white/30 disabled:opacity-60";

function Detail({
  it,
  code,
  isLast,
  offline,
  locked,
  onNext,
  onBack,
  onBookmark,
}: {
  it: ReviewItem;
  code: string;
  isLast: boolean;
  offline: boolean;
  locked: boolean;
  onNext: () => void;
  onBack: () => void;
  onBookmark: (on: boolean) => void;
}) {
  const router = useRouter();
  const online = useOnline();
  const q = it.question;
  const [marked, setMarked] = useState(it.bookmarked);
  const [reportOpen, setReportOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [practising, setPractising] = useState(false);

  const key = q.correctOption;
  const right = key != null ? LETTERS[key] : "?";
  const picked = it.chosen != null ? LETTERS[it.chosen] : null;
  const short = q.text.length <= 60 && !q.text.includes("\n");
  // Only the right answer and the one they picked: the rest is noise once it's marked.
  const shown = q.options.map((text, n) => ({ text, n })).filter((o) => o.n === key || o.n === it.chosen);
  const state = (n: number): OptionState => (n === key ? (!q.answerVerified ? "likely" : it.chosen === n ? "picked" : "correct") : "wrong");
  const heading = it.correct || !picked ? `Why it is ${right}` : `Why isn't it ${picked}?`;
  const body = !it.correct && q.trap ? q.trap : q.explanation;
  const nothing = !body && !q.workedSteps?.length;
  const nextLabel = isLast ? "Back to the list" : "Next answer";

  async function toggleMark() {
    const next = !marked;
    setMarked(next);
    onBookmark(next);
    await api(`/me/bookmarks/${q.id}`, { method: next ? "PUT" : "DELETE" }).catch(() => {
      setMarked(!next);
      onBookmark(!next);
    });
  }

  return (
    <AppFrame>
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-16">
        <div className="flex flex-col">
          <BackBar
            title={`Question ${it.number}`}
            onBack={onBack}
            right={
              <>
                <span className="min-w-0 truncate text-[15px] text-ink3">{[code, it.topicName].filter(Boolean).join(", ")}</span>
                {!offline && (
                  <button type="button" aria-label={marked ? "Remove bookmark" : "Bookmark this question"} aria-pressed={marked} onClick={toggleMark} className="-mr-3 flex h-11 w-11 flex-none items-center justify-center rounded-xl hover:bg-raised">
                    <Icon name="bookmark" size={26} fill={marked ? "currentColor" : "none"} />
                  </button>
                )}
              </>
            }
          />
          <h1 className={short ? "font-display text-[34px] leading-[1.12]" : "text-[22px] leading-snug font-bold"} style={{ textWrap: "pretty" }}>
            <MathText text={q.text} />
          </h1>
          {q.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={q.imageUrl} alt={q.imageAlt ?? "Diagram for this question"} className="mt-4 max-h-60 self-start rounded-[16px] border border-line bg-white p-2" />
          )}
          {!q.answerVerified && <span className="pt-4"><Tag tone="warn">Likely correct</Tag></span>}
          <div className="flex flex-col gap-3 pt-5">
            {shown.map((o) => <Option key={o.n} letter={LETTERS[o.n]} text={o.text} state={state(o.n)} />)}
            {it.chosen == null && <span className="text-[15px] text-ink3">You left this one blank.</span>}
          </div>
        </div>

        {locked ? (
          // F14
          <section className={PANEL} style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }}>
            <h2 className="font-display text-[34px] leading-tight lg:text-[30px]">See why</h2>
            <p className="text-[18px] leading-relaxed">Premium shows the explanation for every question you sit.</p>
            <div className="mt-auto flex flex-col items-center gap-3 pt-10">
              <NavyButton onClick={() => askForPremium("Premium shows the explanation for every question you sit.")}>See Premium</NavyButton>
              <button type="button" onClick={onNext} className="min-h-11 rounded-[12px] px-4 text-[17px] font-bold hover:bg-white/30">{nextLabel}</button>
            </div>
          </section>
        ) : (
          // F12 / F13
          <section className={PANEL} style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }}>
            <h2 className="font-display text-[34px] leading-tight lg:text-[30px]">{heading}</h2>
            {nothing && <p className="text-[18px] leading-relaxed">There is no explanation for this one yet. Ask a follow-up and we will walk you through it.</p>}
            {body && <p className="text-[18px] leading-relaxed"><MathText text={body} /></p>}
            {!it.correct && q.trap && q.explanation && <p className="text-[16px] leading-relaxed"><MathText text={q.explanation} /></p>}
            {q.workedSteps?.map((s, n) => (
              <p key={n} className="font-display text-[30px] leading-tight lg:text-[28px]"><MathText text={s} /></p>
            ))}
            {q.answerVerified ? (
              <span className="flex items-center gap-3 text-[16px]"><Icon name="check" size={20} />Checked by a tutor</span>
            ) : (
              <p className="text-[15px] leading-relaxed">A tutor has not checked this one yet. It stays out of exams until they do.</p>
            )}
            {!offline && (
              <button type="button" onClick={() => setReportOpen(true)} className={ON_SKY}>
                <Icon name="report" size={20} />Report a problem
              </button>
            )}
            {q.topicId && !offline && it.topicName && (
              <button
                type="button"
                disabled={practising || !online}
                onClick={async () => {
                  setPractising(true);
                  try {
                    router.push(await startOnline({ mode: "topic", topicId: q.topicId! }));
                  } catch {
                    setPractising(false);
                  }
                }}
                className={ON_SKY}
              >
                <Icon name="target" size={20} />Practise {it.topicName}
              </button>
            )}
            <div className="mt-auto flex flex-col items-center gap-3 pt-10 lg:pt-8">
              {!offline && (
                <button
                  type="button"
                  onClick={() => router.push(`/ask?q=${q.id}&n=${it.number}${it.chosen != null ? `&chosen=${it.chosen}` : ""}`)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-[12px] px-4 text-[17px] font-bold hover:bg-white/30"
                >
                  <Icon name="chat" size={22} />Ask a follow-up
                </button>
              )}
              <NavyButton onClick={onNext}>{nextLabel}</NavyButton>
            </div>
          </section>
        )}
      </div>

      <ReportModal open={reportOpen} questionId={q.id} onClose={() => setReportOpen(false)} onSent={() => { setReportOpen(false); setSent(true); }} />
      {/* F16 */}
      <Modal open={sent} onClose={() => setSent(false)} label="Report sent">
        <IconTile glyph="check" tone="sky" size={64} />
        <ModalTitle>Report sent</ModalTitle>
        <ModalText>A tutor will check question {it.number}. If the answer changes, your score is fixed and we will tell you.</ModalText>
        <Button full onClick={() => setSent(false)}>Done</Button>
      </Modal>
    </AppFrame>
  );
}

const REASONS = [
  ["wrong_key", "The answer is wrong"],
  ["unclear_explanation", "The explanation doesn't make sense"],
  ["typo", "A typo or missing option"],
  ["other", "Something else"],
] as const;

/** F15. Three reports hide the question until an admin looks at it. */
function ReportModal({ open, questionId, onClose, onSent }: { open: boolean; questionId: string; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState<(typeof REASONS)[number][0]>("wrong_key");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal open={open} onClose={onClose} label="Report a problem" locked={busy}>
      <ModalTitle>What is wrong with it?</ModalTitle>
      <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="What is wrong">
        {REASONS.map(([k, label]) => (
          <Choice key={k} title={label} chosen={reason === k} onClick={() => setReason(k)} />
        ))}
      </div>
      <Field label="Add a note" placeholder="Optional" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      {err && <Banner tone="bad" icon="alert">{err}</Banner>}
      <Button
        full
        loading={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await api(`/questions/${questionId}/report`, { method: "POST", body: { reason, note: note.trim() || undefined } });
            setNote("");
            onSent();
          } catch (e) {
            const x = e as ApiError;
            setErr(x.offline ? "No network. Your report was not sent. Try again when you are online." : x.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Send report
      </Button>
    </Modal>
  );
}
