"use client";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { fmtClock } from "@/components/ui/kit";
import { BackBar, QuietButton, Ring, ordinal } from "./ui";

/** Counts down to the next set, once a second. */
function useLeft(to: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!to) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [to]);
  return to ? Math.max(0, (Date.parse(to) - now) / 1000) : null;
}

function hms(sec: number) {
  const s = Math.floor(sec);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

/** D11: today's score, place so far, and when the next set opens. */
export function DailyResult({
  score,
  wrong,
  total = 10,
  rank,
  players,
  seconds,
  resetsAt,
  reviewHref,
  onClose,
}: {
  score: number;
  wrong?: number;
  total?: number;
  rank: number | null;
  players: number | null;
  seconds: number | null;
  resetsAt: string | null;
  reviewHref: string | null;
  onClose?: () => void;
}) {
  const left = useLeft(resetsAt);
  return (
    <div className="flex flex-1 flex-col px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
      <BackBar onBack={onClose} />
      <span className="text-[15px] font-bold">Today&apos;s challenge</span>
      <div className="flex flex-col items-center gap-1 pt-6 text-center">
        <div className="w-[290px] lg:w-[220px]">
          <Ring right={score} wrong={wrong ?? 0} total={total} value={score} sub={`out of ${total}`} />
        </div>
        {rank != null && players != null && <strong className="pt-6 text-[22px] lg:pt-4 lg:text-[19px]">{ordinal(rank)} of {players.toLocaleString()} so far today</strong>}
        {seconds != null && <span className="text-[15px] text-ink3">Finished in {fmtClock(seconds)}</span>}
      </div>
      {left != null && (
        <div className="mt-8 flex items-center justify-between gap-4 rounded-[20px] bg-raised px-5 py-4 lg:mt-5">
          <span className="flex flex-col gap-0.5">
            <strong className="text-[18px]">Next challenge</strong>
            <span className="text-[15px] text-ink3">A new set at midnight</span>
          </span>
          <strong className="text-[22px] tabular" role="timer" aria-label="Time until the next challenge">{hms(left)}</strong>
        </div>
      )}
      <div className="mt-auto flex flex-col-reverse gap-2 pt-8 pb-6 lg:mt-5 lg:flex-row lg:items-center lg:gap-4 lg:pb-0">
        <ButtonLink href="/ranks" full className="lg:w-[220px] lg:flex-none">See the board</ButtonLink>
        {reviewHref && <QuietButton href={reviewHref}>Review answers</QuietButton>}
      </div>
    </div>
  );
}
