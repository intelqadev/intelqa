"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { authHeaders } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { askLater, useAskLater } from "@/lib/offline";
import { Gate } from "@/components/gate";
import { KeyedBySearch } from "@/components/keyed";
import { Skeleton } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon, Spinner } from "@/components/ui/icon";
import { MathText } from "@/components/ui/math-text";
import { AppTop, BackButton, Empty, Modal, Tile } from "@/components/account/ui";
import { LETTERS } from "@/shared/game";

type AskData = {
  question: {
    id: string;
    text: string;
    options: string[];
    correctOption: number | null;
    /** Older cached copies may not have these. */
    courseCode?: string;
    topicId?: string | null;
    topicName?: string | null;
  };
  messages: { role: "user" | "assistant"; content: string }[];
  used: number;
  remaining: number;
  limit: number;
  trial?: boolean;
};

type Msg = { role: "user" | "assistant"; content: string; failed?: boolean };

/** G1: the first suggestion names the student's own pick when it's short enough to quote. */
function suggestions(q: AskData["question"] | undefined, chosen: number | null) {
  const quote = (n: number | null) => {
    const t = n != null ? q?.options[n]?.trim() : undefined;
    return t && t.length <= 40 ? t : null;
  };
  const mine = quote(chosen);
  const key = quote(q?.correctOption ?? null);
  const first =
    chosen != null && chosen !== q?.correctOption && mine
      ? `Why isn't ${mine} the answer?`
      : chosen == null && key
        ? `Why is ${key} the answer?`
        : "Why is my answer wrong?";
  return [first, "Give me 3 more examples like this", "Explain it like I'm in SS2"];
}

export default function AskPage() {
  return (
    <Gate>
      <Suspense>
        <KeyedBySearch>
          <Ask />
        </KeyedBySearch>
      </Suspense>
    </Gate>
  );
}

/** G1–G5: AI follow-up scoped to one question, capped per day. */
function Ask() {
  const sp = useSearchParams();
  const qid = sp.get("q") ?? "";
  const chosenRaw = sp.get("chosen");
  const chosen = chosenRaw != null ? Number(chosenRaw) : null;
  const numRaw = sp.get("n");
  const num = numRaw != null && Number(numRaw) > 0 ? Number(numRaw) : null;
  const router = useRouter();
  const online = useOnline();
  const { data, error, reload } = useApi<AskData>(qid ? `/questions/${qid}/ask` : null);
  const [local, setLocal] = useState<Msg[] | null>(null);
  const [usedNow, setUsedNow] = useState(0);
  const [limitHit, setLimitHit] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const messages: Msg[] = local ?? data?.messages ?? [];
  const setMessages = (fn: (m: Msg[]) => Msg[]) => setLocal((prev) => fn(prev ?? data?.messages ?? []));
  const remaining = limitHit ? 0 : data ? Math.max(0, data.remaining - usedNow) : null;
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const saved = useAskLater();

  const lastText = messages.at(-1)?.content;
  useEffect(() => bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }), [messages.length, lastText]);

  async function send(text: string) {
    const msg = text.trim();
    if (!msg || streaming) return;
    if (remaining === 0) {
      setLimitOpen(true);
      return;
    }
    setInput("");
    setStreaming(true);
    setMessages((m) => [...m.filter((x) => !x.failed), { role: "user", content: msg }, { role: "assistant", content: "" }]);
    const fail = () => setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: "", failed: true }]);
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      const res = await fetch(`/api/questions/${qid}/ask`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(await authHeaders()) },
        body: JSON.stringify({ message: msg, chosenOption: chosen }),
        signal: ctl.signal,
      });
      if (!res.ok || !res.body) {
        if (res.status === 429 || res.status === 402) {
          setLimitHit(true);
          setLimitOpen(true);
          // The question wasn't answered, so take it back off the screen.
          setMessages((m) => m.slice(0, -2));
          setInput(msg);
          return;
        }
        return fail();
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        if (acc.includes("\n[[error]]")) return fail();
        setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: acc }]);
      }
      setUsedNow((n) => n + 1);
      askLater.remove(qid);
    } catch (e) {
      // Stop keeps whatever arrived; anything else is a failed reply.
      if ((e as Error).name !== "AbortError") fail();
      else setMessages((m) => (m.at(-1)?.content ? m : m.slice(0, -1)));
    } finally {
      abort.current = null;
      setStreaming(false);
    }
  }

  const q = data?.question;
  const title = num ? `Ask about question ${num}` : "Ask about this question";
  const left = remaining == null ? "" : data?.trial ? (remaining ? `${remaining} free` : "0 left") : remaining ? `${remaining} left today` : "0 left";
  const limit = data?.limit ?? 5;
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const failed = messages.at(-1)?.failed;

  const header = (
    <div className="flex items-center gap-2 pt-3 pb-4 lg:pt-0">
      <BackButton close />
      <strong className="min-w-0 flex-1 truncate text-[18px] font-bold text-ink lg:text-[15px]">{title}</strong>
      <span className="flex-none text-[16px] text-ink2 lg:text-[13px]">{left}</span>
    </div>
  );

  const pick = (n: number | null) => (n != null && q ? `${LETTERS[n]}, ${q.options[n]}` : null);
  const card = q ? (
    <div className="flex flex-col gap-1.5 rounded-[20px] bg-raised px-5 py-4 lg:rounded-[16px] lg:px-3 lg:py-2.5">
      <strong className="text-[17px] font-bold text-ink lg:text-[14px]"><MathText text={q.text} /></strong>
      <span className="text-[15px] text-ink2 lg:text-[12px]">
        {chosen != null ? <>You picked <MathText text={pick(chosen) ?? ""} />. </> : "You skipped it. "}
        {q.correctOption != null && <>The answer is <MathText text={pick(q.correctOption) ?? ""} />.</>}
      </span>
    </div>
  ) : (
    <Skeleton className="h-[100px] rounded-[20px]" />
  );

  // G5: Ask needs a server. Offer to keep the question until the phone is back online.
  if (!online && !streaming) {
    const isSaved = saved.some((x) => x.questionId === qid);
    return (
      <Shell>
        {header}
        {q && card}
        <Empty
          glyph="offline"
          tone="raised"
          title="Ask needs data"
          action={
            <Button
              full
              className="lg:w-[168px] lg:flex-none"
              icon={isSaved ? "check" : undefined}
              disabled={isSaved || !qid}
              onClick={() => askLater.save({ questionId: qid, chosen, number: num, courseCode: q?.courseCode ?? null, text: q?.text ?? null })}
            >
              {isSaved ? "Saved for later" : "Save for later"}
            </Button>
          }
        >
          {isSaved ? "It is in your bookmarks. Send it from there when you are online." : "Save the question and send it when you are online."}
        </Empty>
      </Shell>
    );
  }

  if (error && !data) {
    return (
      <Shell>
        {header}
        <Empty glyph="report" tone="bad" title={error.status === 402 || error.status === 403 ? "Ask is not open for this one" : "This did not load"} action={<Button full className="lg:w-[168px] lg:flex-none" onClick={reload}>Try again</Button>}>
          {error.message}
        </Empty>
      </Shell>
    );
  }

  const waiting = saved.filter((x) => x.questionId !== qid);
  return (
    <Shell>
      {header}
      {card}
      {waiting.length > 0 && (
        <p className="pt-3 text-[14px] text-ink2">
          Saved to ask:{" "}
          {waiting.slice(0, 3).map((x, n) => (
            <span key={x.questionId}>
              {n > 0 && ", "}
              <Link className="font-bold text-ink underline" href={`/ask?q=${x.questionId}${x.number ? `&n=${x.number}` : ""}${x.chosen != null ? `&chosen=${x.chosen}` : ""}`}>
                {[x.courseCode, x.number ? `question ${x.number}` : null].filter(Boolean).join(", ") || `Question ${n + 1}`}
              </Link>
            </span>
          ))}
        </p>
      )}

      <main className="flex flex-1 flex-col gap-4 pt-6 lg:flex-none lg:gap-4 lg:pt-5" aria-live="polite">
        {messages.map((m, n) =>
          m.role === "user" ? (
            <div key={n} className="max-w-[80%] self-end rounded-[18px] bg-accent px-5 py-3.5 text-[17px] leading-snug text-on-accent lg:rounded-[14px] lg:px-3 lg:py-2.5 lg:text-[14px]">
              <MathText text={m.content} />
            </div>
          ) : m.failed ? (
            <div key={n} className="flex flex-col gap-4">
              <div className="flex items-start gap-3 rounded-[20px] bg-bad-tint px-5 py-4" role="alert">
                <span className="mt-0.5 text-bad-text"><Icon name="report" size={22} /></span>
                <span className="flex flex-col gap-1">
                  <strong className="text-[17px] font-bold text-bad-text lg:text-[15px]">No answer yet</strong>
                  <span className="text-[15px] leading-snug text-ink lg:text-[14px]">That reply did not come through. It does not count toward your {limit}.</span>
                </span>
              </div>
              <Button kind="secondary" full className="lg:w-[168px] lg:flex-none" onClick={() => send(lastUser)}>Try again</Button>
            </div>
          ) : (
            <div key={n} className="flex max-w-[90%] flex-col gap-3 self-start rounded-[20px] bg-raised px-5 py-4 text-[17px] leading-relaxed whitespace-pre-wrap text-ink lg:max-w-[43%] lg:rounded-[16px] lg:px-3 lg:py-2.5 lg:text-[14px]">
              {m.content && <MathText text={m.content} />}
              {streaming && n === messages.length - 1 && (
                <span className="flex items-center gap-2.5 text-[15px] text-ink2 lg:text-[13px]"><Spinner size={18} />Writing</span>
              )}
            </div>
          ),
        )}
        <div ref={bottom} />
      </main>

      <div className="flex flex-col gap-3 pt-4 lg:pt-5" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {!messages.length && remaining !== 0 && q && (
          <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:gap-2">
            {suggestions(q, chosen).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="min-h-11 rounded-[18px] border-[1.5px] border-line bg-surface px-5 py-4 text-left text-[17px] font-bold text-ink transition-colors duration-[120ms] hover:bg-raised lg:rounded-[12px] lg:px-3 lg:py-2 lg:text-[14px]"
              >
                <MathText text={s} />
              </button>
            ))}
          </div>
        )}
        {streaming ? (
          <Button kind="secondary" full className="lg:w-[168px] lg:flex-none" onClick={() => abort.current?.abort()}>Stop</Button>
        ) : (
          <form
            className="flex items-center gap-2 rounded-[18px] border-[1.5px] border-line bg-surface py-2 pr-2 pl-5 focus-within:border-ink lg:rounded-[14px] lg:pl-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              placeholder={messages.length ? "Ask something else" : "Type your question"}
              className="h-11 min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink2 lg:text-[14px]"
              aria-label="Your question"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send"
              className="flex h-11 w-11 flex-none items-center justify-center rounded-[12px] bg-accent text-on-accent disabled:opacity-100 lg:h-8 lg:w-8 lg:rounded-[9px]"
            >
              <Icon name="arrowUp" size={20} />
            </button>
          </form>
        )}
        {!failed && <span className="text-[16px] leading-snug text-ink lg:text-[12px] lg:text-ink2">AI answers can be wrong. Trust the checked explanation.</span>}
      </div>

      {/* G3 */}
      <Modal open={limitOpen} onClose={() => setLimitOpen(false)} label="Ask limit">
        <Tile glyph="chat" tone="raised" size={68} icon={24} />
        {data?.trial ? (
          <>
            <strong className="font-display text-[34px] leading-[1.08] text-ink lg:text-[28px]">You have used your free question</strong>
            <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">Premium gives you {limit} a day. The checked explanation is always there.</p>
            <Button full onClick={() => router.push("/me/premium")}>See Premium</Button>
          </>
        ) : (
          <>
            <strong className="font-display text-[34px] leading-[1.08] text-ink lg:text-[28px]">You have used today&apos;s {limit} questions</strong>
            <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">Ask opens again at midnight. The checked explanation is always there.</p>
            <Button full onClick={() => router.back()}>Back to the explanation</Button>
          </>
        )}
        <Button full kind="quiet" onClick={() => setLimitOpen(false)}>Not now</Button>
      </Modal>
    </Shell>
  );
}

/** Outside the tab layout: own desktop top bar, phone column, 550px column on desktop. */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <AppTop />
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pb-5 lg:max-w-[550px] lg:flex-none lg:px-0 lg:pt-10">
        {children}
      </div>
    </div>
  );
}
