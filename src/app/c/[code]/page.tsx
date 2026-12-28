"use client";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { setNext } from "@/lib/next-url";
import { startOnline } from "@/lib/start";
import { isPremiumError } from "@/lib/premium";
import { Skeleton, fmtClock } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { BackButton, Empty } from "@/components/account/ui";
import { Coral, NAVY_BTN } from "@/components/account/coral";

type Challenge = {
  code: string;
  expired: boolean;
  expiresAt: string;
  creator: { name: string; department: string | null };
  course: { id: string; code: string; title: string };
  paper: { id: string; session: string; examType: string; timeLimitMin: number; questions: number };
  target: { score: number; maxScore: number; timeTakenSec: number } | null;
};
type Side = { score: number; maxScore: number; percent: number; timeTakenSec: number } | null;
type Compare = { you: Side; them: { name: string } & Partial<NonNullable<Side>>; topics: { name: string; you: { correct: number; total: number } | null; them: { correct: number; total: number } | null }[]; paperId: string };

const clock = (sec: number) => fmtClock(sec).replace(/^0(\d)/, "$1");
const first = (n: string) => n.split(/\s+/)[0];

/** H10 (works signed out), H11 (both results side by side) and H12 (ended). */
function ChallengePage() {
  const { code } = useParams<{ code: string }>();
  const { status, me } = useAuth();
  const router = useRouter();
  const [ch, setCh] = useState<Challenge | null>(null);
  const [cmp, setCmp] = useState<Compare | null>(null);
  const [err, setErr] = useState<{ message: string; missing: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    fetch(`/api/public/challenges/${code}`)
      .then(async (r) => (r.ok ? setCh(await r.json()) : setErr({ message: (await r.json().catch(() => ({}))).error ?? "This challenge doesn't exist", missing: r.status === 404 })))
      .catch(() => setErr({ message: "No connection. Open the link again when you have data.", missing: false }));
  }, [code, tick]);
  useEffect(() => {
    if (status === "signedIn" && me?.onboarded) api<Compare>(`/challenges/${code}/compare`).then(setCmp).catch(() => {});
  }, [status, me, code]);

  async function accept() {
    if (status !== "signedIn" || !me?.onboarded) {
      setNext(`/c/${code}`);
      router.push(status === "signedIn" ? "/setup" : "/welcome");
      return;
    }
    setBusy(true);
    try {
      router.push(await startOnline({ mode: "challenge", challengeCode: code }));
    } catch (e) {
      if (!isPremiumError(e)) setErr({ message: (e as ApiError).message, missing: false });
      setBusy(false);
    }
  }

  if (err) {
    return (
      <Plain>
        <Empty
          glyph="report"
          tone={err.missing ? "raised" : "bad"}
          title={err.missing ? "This challenge does not exist" : "The challenge did not open"}
          action={err.missing ? <Button full className="lg:w-[168px] lg:flex-none" onClick={() => router.push("/home")}>Go home</Button> : <Button full className="lg:w-[168px] lg:flex-none" onClick={() => { setErr(null); setTick((t) => t + 1); }}>Try again</Button>}
        >
          {err.missing ? "Check the link with whoever sent it." : err.message}
        </Empty>
      </Plain>
    );
  }

  if (!ch) {
    return (
      <Coral label="Loading challenge">
        <div className="flex flex-col gap-4 pt-16" aria-busy="true">
          <Skeleton className="h-5 w-48 !bg-white/30" />
          <Skeleton className="h-32 w-4/5 rounded-[18px] !bg-white/30" />
        </div>
      </Coral>
    );
  }

  // H11
  if (cmp?.you) {
    const you = cmp.you;
    const them = cmp.them;
    const ts = them.score ?? -1;
    const tie = you.score === ts;
    const won = you.score > ts || (tie && you.timeTakenSec < (them.timeTakenSec ?? Infinity));
    const name = first(them.name ?? ch.creator.name);
    return (
      <Plain>
        <h1 className="pt-6 font-display text-[44px] text-ink lg:pt-4 lg:text-[30px]">{won ? `You beat ${name}` : tie && you.timeTakenSec === them.timeTakenSec ? `You drew with ${name}` : `${name} beat you`}</h1>
        <div className="grid grid-cols-2 gap-3 pt-6">
          <ScoreCard who="You" score={you.score} max={you.maxScore} sec={you.timeTakenSec} win={won} mine />
          <ScoreCard who={name} score={them.score ?? 0} max={them.maxScore ?? ch.paper.questions} sec={them.timeTakenSec ?? 0} win={!won && !(tie && you.timeTakenSec === them.timeTakenSec)} />
        </div>
        {tie && <p className="pt-4 text-[15px] text-ink2 lg:text-[13px]">Same score, so the faster time wins.</p>}
        {cmp.topics.length > 0 && (
          <section className="flex flex-col pt-6">
            <h2 className="pb-2 text-[21px] font-bold text-ink lg:text-[17px]">By topic</h2>
            {cmp.topics.map((t, i) => (
              <div key={t.name} className={`flex items-center gap-4 py-3.5 text-[18px] lg:text-[15px] ${i < cmp.topics.length - 1 ? "border-b border-line" : ""}`}>
                <span className="min-w-0 flex-1 truncate text-ink">{t.name}</span>
                <strong className="w-[72px] text-right font-bold text-ink tabular">{t.you ? `${t.you.correct} of ${t.you.total}` : "None"}</strong>
                <strong className="w-[72px] text-right font-bold text-ink2 tabular">{t.them ? `${t.them.correct} of ${t.them.total}` : "None"}</strong>
              </div>
            ))}
          </section>
        )}
        <div className="flex flex-col gap-2 pt-8 max-lg:mt-auto lg:flex-row-reverse lg:justify-end lg:gap-4">
          <Button full className="lg:w-[168px] lg:flex-none" loading={busy} working="Starting" onClick={accept}>Rematch</Button>
          <Button
            kind="quiet"
            icon="share"
            full
            className="lg:w-auto lg:flex-none"
            onClick={() => {
              const text = `I got ${you.score} of ${you.maxScore} on ${ch.course.code} ${ch.paper.session}. ${window.location.href}`;
              if (navigator.share) navigator.share({ text }).catch(() => {});
              else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
            }}
          >
            Share
          </Button>
        </div>
      </Plain>
    );
  }

  // H12: an ended link still points somewhere useful.
  if (ch.expired) {
    return (
      <Plain>
        <Empty glyph="stopwatch" tone="raised" title="This challenge has ended" action={<Button full className="lg:w-[168px] lg:flex-none" onClick={() => router.push(`/course?id=${ch.course.id}`)}>Sit the paper</Button>}>
          Links last 7 days. You can still sit the paper and send your own.
        </Empty>
      </Plain>
    );
  }

  // H10
  const t = ch.target;
  const sender = first(ch.creator.name);
  return (
    <Coral label="Challenge">
      <div className="flex flex-1 flex-col pt-12 lg:grid lg:flex-none lg:grid-cols-2 lg:items-center lg:gap-16 lg:pt-0">
        <div className="flex flex-col">
          <span className="text-[19px] font-bold lg:text-[13px]">{sender} sent you a challenge</span>
          <h1 className="pt-3 font-display text-[76px] leading-[0.98] lg:text-[72px]">{t ? `Beat my ${t.score} out of ${t.maxScore}` : `Beat ${sender} on ${ch.course.code}`}</h1>
          <p className="hidden pt-6 text-[15px] lg:block">{ch.course.code}. Same {ch.paper.questions} questions, {ch.paper.timeLimitMin} minutes.</p>
          <div className="hidden pt-6 lg:block">
            <Button full className={NAVY_BTN} loading={busy} working="Starting" onClick={accept}>Take the challenge</Button>
          </div>
        </div>
        <div className="flex flex-col">
          {t && t.maxScore <= 20 && (
            <div className="grid grid-cols-5 gap-4 pt-10 lg:gap-x-8 lg:gap-y-3 lg:pt-0" aria-label={`${t.score} right out of ${t.maxScore}`} role="img">
              {Array.from({ length: t.maxScore }, (_, i) => (
                <span key={i} className={`aspect-square w-full rounded-full lg:w-11 ${i < t.score ? "bg-navy" : "border-[5px] border-navy"}`} />
              ))}
            </div>
          )}
          <p className="pt-6 text-[19px] lg:hidden">{ch.course.code}. Same {ch.paper.questions} questions, {ch.paper.timeLimitMin} minutes.</p>
        </div>
      </div>
      <div className="pt-8 lg:hidden">
        <Button full className={NAVY_BTN} loading={busy} working="Starting" onClick={accept}>Take the challenge</Button>
      </div>
    </Coral>
  );
}

function ScoreCard({ who, score, max, sec, win, mine }: { who: string; score: number; max: number; sec: number; win: boolean; mine?: boolean }) {
  return (
    <div className={`flex flex-col gap-1 rounded-[24px] p-5 lg:rounded-[20px] ${mine ? "bg-sky text-navy" : "bg-raised text-ink"}`}>
      <div className="flex items-center justify-between gap-2">
        <strong className="text-[18px] font-bold lg:text-[15px]">{who}</strong>
        {win && <span className="rounded-[8px] bg-navy px-2 py-1 text-[14px] font-bold text-white lg:text-[12px]">Winner</span>}
      </div>
      <strong className="font-display text-[46px] leading-none tabular lg:text-[34px]">{score} of {max}</strong>
      <span className="pt-1 text-[18px] tabular lg:text-[14px]">{clock(sec)}</span>
    </div>
  );
}

/** White screens in this flow: close at the top-left, phone column, 550px on desktop. */
function Plain({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-3 pb-5 lg:max-w-[550px] lg:flex-none lg:px-0 lg:pt-16">
        <BackButton close href="/home" />
        {children}
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <ChallengePage />
    </Suspense>
  );
}
