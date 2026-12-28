"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { startOnline } from "@/lib/start";
import type { ApiError } from "@/lib/api";
import { askForPremium, isPremiumError } from "@/lib/premium";
import type { StudentQuiz } from "@/lib/types";
import { Banner, Skeleton } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon, type Glyph } from "@/components/ui/icon";
import { BackBar, QuietButton, StatBox, StatePage } from "@/components/practice/ui";

export default function QuizPage() {
  return (
    <Suspense>
      <Quiz />
    </Suspense>
  );
}

const longDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

/** D8 (first sitting) and D9 (sat before): what it is, the rules, one button. */
function Quiz() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const online = useOnline();
  const { data, error, loading, reload } = useApi<{ quiz: StudentQuiz }>(id ? `/quizzes/${id}` : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!data && loading) {
    return (
      <div className="flex flex-col gap-5 px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0" aria-busy="true" aria-label="Loading">
        <BackBar />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-10 w-2/3" />
        <div className="flex gap-2.5"><Skeleton className="h-[84px] flex-1 rounded-[18px]" /><Skeleton className="h-[84px] flex-1 rounded-[18px]" /><Skeleton className="h-[84px] flex-1 rounded-[18px]" /></div>
        <Skeleton className="h-28 rounded-[20px]" />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
        <StatePage
          head={<BackBar />}
          glyph={online ? "alert" : "offline"}
          title={!online ? "No network" : error?.status === 404 ? "This quiz is not available" : "This quiz did not load"}
          actions={online && error?.status !== 404 ? <Button full className="lg:w-auto lg:flex-none" onClick={reload}>Try again</Button> : <ButtonLink href="/practise" full className="lg:w-auto lg:flex-none">Back to Practise</ButtonLink>}
        >
          {!online ? "Quizzes need data so everyone sits the same set." : error?.status === 404 ? "It may have been taken down by your admin." : "Your scores are safe. Check your connection and try again."}
        </StatePage>
      </div>
    );
  }

  const q = data.quiz;
  const closed = q.status === "closed";
  const sat = q.sittings > 0 && q.best != null;

  async function start() {
    if (q.locked) return askForPremium("Quizzes from your admins are part of Premium.");
    setBusy(true);
    setErr(null);
    try {
      router.push(await startOnline({ mode: "quiz", quizId: q.id }));
    } catch (e) {
      if (!isPremiumError(e)) setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  const rule = (glyph: Glyph, title: ReactNode, sub?: ReactNode) => (
    <li className="flex items-center gap-4 py-4">
      <Icon name={glyph} size={24} />
      <span className="flex flex-col gap-0.5">
        <strong className="text-[18px]">{title}</strong>
        {sub && <span className="text-[15px] text-ink3">{sub}</span>}
      </span>
    </li>
  );

  return (
    <div className="flex flex-1 flex-col px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
      <BackBar />
      <span className="text-[15px] font-bold">Set by your {q.course.code} admin</span>
      <h1 className="pt-3 pb-5 font-display text-[38px] leading-[1.05]">{q.title}</h1>
      {sat ? (
        <div className="flex items-start justify-between gap-4 rounded-[24px] bg-raised px-6 py-5">
          <span className="flex flex-col gap-1">
            <span className="text-[15px] text-ink3">Best score</span>
            <strong className="font-display text-[48px] leading-none tabular">{Math.round((q.best! / 100) * q.questions)} of {q.questions}</strong>
          </span>
          <span className="flex flex-col gap-1 pt-3 text-right">
            <span className="text-[15px] text-ink3">Times sat</span>
            <strong className="text-[20px]">{q.sittings}</strong>
          </span>
        </div>
      ) : (
        <div className="flex gap-2.5">
          <StatBox value={q.questions} label="questions" />
          <StatBox value={`${q.timeLimitMin} min`} label="time limit" />
          <StatBox value={q.negativeMark > 0 ? `−${q.negativeMark}` : "None"} label={q.negativeMark > 0 ? "per wrong answer" : "minus marks"} />
        </div>
      )}
      {!sat && q.instructions && (
        <div className="mt-5 flex flex-col gap-1.5 rounded-[20px] bg-raised px-5 py-4">
          <strong className="text-[15px]">Note from your admin</strong>
          <p className="text-[19px] leading-snug whitespace-pre-line">{q.instructions}</p>
        </div>
      )}
      <ul className="flex flex-col divide-y divide-line pt-3">
        {rule("refresh", "Sit it as often as you like", "We keep your best score")}
        {q.closesAt && rule("calendar", `${closed ? "Closed on" : "Open until"} ${longDay(q.closesAt)}`)}
      </ul>
      {closed && <Banner icon="lock" title="This quiz has closed">Your answers are still here to review.</Banner>}
      {!online && <Banner icon="offline" title="No network">Quizzes need data so everyone sits the same set.</Banner>}
      {err && <Banner tone="bad" icon="alert">{err}</Banner>}
      <div className="mt-auto flex flex-col-reverse gap-2 pt-8 pb-6 lg:mt-4 lg:flex-row lg:items-center lg:gap-4 lg:pb-0">
        {!closed && (q.openAttemptId ? (
          <ButtonLink href={`/session?id=${q.openAttemptId}`} full className="lg:w-[220px] lg:flex-none">Resume quiz</ButtonLink>
        ) : (
          <Button full loading={busy} working="Opening" disabled={!online} className="lg:w-[220px] lg:flex-none" onClick={start}>
            {sat ? "Sit it again" : "Start quiz"}
          </Button>
        ))}
        {q.lastAttemptId && <QuietButton href={`/review?id=${q.lastAttemptId}&filter=all`}>Review answers</QuietButton>}
      </div>
    </div>
  );
}
