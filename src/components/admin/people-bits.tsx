"use client";
import { Bar } from "@/components/ui/kit";

/** "ICAN Foundation", "Ilorin, 100 level", "JAMB, 4 subjects". */
export function studying(s: { stage: string | null; institution: string | null; level: number | null }) {
  if (s.stage) return s.stage;
  if (s.institution && s.level) return `${s.institution}, ${s.level} level`;
  return s.institution ?? "Not set up yet";
}

export type Scorecard = {
  student: { id: string; name: string; initials: string; path: string | null; stage: string | null; level: number | null; institution: string | null };
  average: number | null;
  tests: number;
  trend: "up" | "down" | "flat" | "few";
  trendPoints: number;
  secondsPerQuestion: number | null;
  last10: { at: string; pct: number }[];
  topics: { name: string; course: string; pct: number; answered: number }[];
  attempts: { id: string; at: string; course: string; mode: string; title: string; score: number; total: number; pct: number; right: number; wrong: number; skipped: number; seconds: number }[];
  lastActive: string | null;
  streak?: number | { current?: number; days?: number } | null;
  subtitle?: string | null;
};

export function streakDays(s: Scorecard["streak"]) {
  if (s == null) return null;
  if (typeof s === "number") return s;
  return s.current ?? s.days ?? null;
}

/**
 * "Last 10 tests": a navy line over three grey guide lines, the latest point in coral.
 * The scale is fixed at 0–100% so a flat line means steady scores, not a zoomed-in wobble.
 */
export function ScoreLine({ points }: { points: { at: string; pct: number }[] }) {
  const W = 400;
  const H = 140;
  const pad = 6;
  if (!points.length) return <p className="py-10 text-center text-[15px] text-ink2">No tests yet.</p>;
  const x = (i: number) => (points.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (points.length - 1));
  const y = (pct: number) => pad + ((100 - pct) / 100) * (H - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.pct).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img" aria-label={`Scores of the last ${points.length} tests, from ${points[0].pct}% to ${last.pct}%`}>
        {[0, 0.5, 1].map((f) => (
          <line key={f} x1={0} x2={W} y1={pad + f * (H - pad * 2)} y2={pad + f * (H - pad * 2)} stroke="var(--line)" strokeWidth={1} />
        ))}
        <path d={d} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.pct)} r={i === points.length - 1 ? 4.5 : 3.5} fill={i === points.length - 1 ? "var(--coral)" : "var(--ink)"} />
        ))}
      </svg>
      <figcaption className="flex justify-between text-[13px] text-ink3">
        <span>Oldest, {points[0].pct}%</span>
        <span>Latest, {last.pct}%</span>
      </figcaption>
    </figure>
  );
}

/** "Topics to work on": name and percent, then a navy bar. */
export function TopicBars({ topics }: { topics: { name: string; pct: number }[] }) {
  if (!topics.length) return <p className="text-[15px] text-ink2">Topics show up after a few tests.</p>;
  return (
    <ul className="flex flex-col gap-4">
      {topics.map((t) => (
        <li key={t.name} className="flex flex-col gap-2">
          <span className="flex justify-between gap-3 text-[15px]">
            <span className="text-ink">{t.name}</span>
            <strong className="tabular">{t.pct}%</strong>
          </span>
          <Bar pct={t.pct} />
        </li>
      ))}
    </ul>
  );
}

export function clock(sec: number) {
  const m = Math.floor(sec / 60);
  return `${m}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
}
