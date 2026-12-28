"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import type { Streak } from "@/lib/types";
import { Skeleton } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { Columns, LoadError, Page, PageHead, Row, Section, Tile } from "@/components/account/ui";
import { STREAK_LADDER } from "@/shared/game";

type StreakData = Streak & { month: string; activeDays: string[] };

const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const lagosToday = () => new Date(Date.now() + LAGOS_OFFSET_MS).toISOString().slice(0, 10);
const shiftDay = (iso: string, by: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
const shiftMonth = (ym: string, by: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
};

/** I3: the streak, a month of practice, the multiplier ladder and freezes. */
export default function StreakPage() {
  const thisMonth = lagosToday().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const { data, error, reload } = useApi<StreakData>(`/me/streak${month === thisMonth ? "" : `?month=${month}`}`);
  const today = lagosToday();

  // The days of the current streak: it ends today, or yesterday if today isn't done yet.
  const run = new Set<string>();
  if (data) {
    const end = data.practisedToday ? today : shiftDay(today, -1);
    for (let i = 0; i < data.current; i++) run.add(shiftDay(end, -i));
  }
  const rung = data ? [...STREAK_LADDER].reverse().find((r) => data.current >= r.days) : undefined;

  const hero = data ? (
    <section className="mt-6 flex flex-col gap-1.5 rounded-[28px] bg-sky p-7 text-navy lg:mt-5 lg:rounded-[22px] lg:p-5">
      <strong className="font-display text-[52px] leading-none lg:text-[34px]">{data.current} day{data.current === 1 ? "" : "s"}</strong>
      <span className="text-[19px] lg:text-[15px]">Your best is {data.best}.</span>
    </section>
  ) : error ? (
    <div className="pt-6"><LoadError title="Your streak did not load" message={error.message} onRetry={reload} /></div>
  ) : (
    <Skeleton className="mt-6 h-[150px] rounded-[28px] lg:h-[92px]" />
  );

  const ladder = (
    <section className="pt-7 lg:pt-6">
      <Section title="XP multiplier" />
      <div className="flex flex-col pt-1">
        {STREAK_LADDER.map((r, i) => (
          <div key={r.days} className={`flex min-h-[64px] items-center justify-between py-3 lg:min-h-[44px] ${i < STREAK_LADDER.length - 1 ? "border-b border-line" : ""}`}>
            <strong className="text-[18px] font-bold text-ink lg:text-[14px]">{r.days} days</strong>
            {rung === r ? (
              <span className="rounded-[10px] bg-sky px-3 py-1.5 text-[15px] font-bold text-navy lg:text-[12px]">{r.multiplier}×, now</span>
            ) : (
              <strong className="text-[18px] font-bold text-ink lg:text-[14px]">{r.multiplier}×</strong>
            )}
          </div>
        ))}
      </div>
      {data && (
        <div className="pt-6">
          <Row lead={<Tile glyph="snow" size={68} icon={24} />} title={`${data.freezes} freeze${data.freezes === 1 ? "" : "s"} saved`} sub="A missed day uses one by itself" last />
        </div>
      )}
    </section>
  );

  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const active = new Set(data?.activeDays ?? []);
  const label = first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const calendar = (
    <section className="pt-7 lg:pt-0">
      <div className="flex items-center justify-between">
        <h2 className="text-[21px] font-bold text-ink lg:text-[17px]">{label}</h2>
        <div className="flex">
          <button type="button" aria-label="Previous month" onClick={() => setMonth((v) => shiftMonth(v, -1))} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised"><Icon name="chevL" size={22} /></button>
          <button type="button" aria-label="Next month" disabled={month >= thisMonth} onClick={() => setMonth((v) => shiftMonth(v, 1))} className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised disabled:opacity-35"><Icon name="chevR" size={22} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-2 pt-3 lg:w-[268px] lg:gap-y-1.5" aria-busy={!data}>
        {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const iso = `${month}-${String(i + 1).padStart(2, "0")}`;
          const isToday = iso === today;
          const inRun = run.has(iso);
          const done = active.has(iso);
          const cls = isToday ? "bg-coral text-navy" : inRun ? "bg-chip text-on-chip" : done ? "bg-sky text-navy" : "text-ink2";
          return (
            <span key={iso} className="flex justify-center">
              <span
                className={`flex h-[50px] w-[50px] items-center justify-center rounded-full text-[16px] font-bold tabular lg:h-8 lg:w-8 lg:text-[11px] ${cls}`}
                aria-label={`${i + 1}${done ? ", practised" : ""}${isToday ? ", today" : ""}`}
              >
                {i + 1}
              </span>
            </span>
          );
        })}
      </div>
    </section>
  );

  return (
    <Page width="wide">
      <Columns
        main={
          <>
            <PageHead title={<span className="sr-only">Streak</span>} />
            {hero}
            <div className="lg:hidden">{calendar}</div>
            {ladder}
          </>
        }
        side={<div className="hidden lg:block">{calendar}</div>}
      />
    </Page>
  );
}
