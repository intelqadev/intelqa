"use client";

/** Last 10 tests (T12): a thin navy line on three guide lines, the latest point in coral. */
export function LineChart({ points, height = 140 }: { points: { at: string; pct: number }[]; height?: number }) {
  const W = 420;
  const H = height;
  const pad = 8;
  if (points.length === 0) return <p className="py-6 text-[14px] text-ink2">No tests yet.</p>;
  const x = (i: number) => (points.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (points.length - 1));
  const y = (p: number) => pad + ((100 - Math.max(0, Math.min(100, p))) / 100) * (H - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.pct).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Last ${points.length} tests: ${points.map((p) => `${Math.round(p.pct)}%`).join(", ")}`}>
      {[0, 50, 100].map((g) => (
        <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="var(--line)" strokeWidth={1} />
      ))}
      <path d={d} fill="none" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.pct)} r={i === points.length - 1 ? 4.5 : 3} fill={i === points.length - 1 ? "var(--coral)" : "var(--ink)"} />
      ))}
      <title>{`Latest: ${Math.round(last.pct)}%`}</title>
    </svg>
  );
}

/** One test (T13): ring with right in navy, wrong in coral, blank in grey; the score in the middle. */
export function ScoreRing({ right, wrong, total, size = 200 }: { right: number; wrong: number; total: number; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const t = Math.max(1, total);
  const rightLen = (right / t) * c;
  const wrongLen = (wrong / t) * c;
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={50} cy={50} r={r} fill="none" stroke="var(--raised2)" strokeWidth={8} />
        <circle cx={50} cy={50} r={r} fill="none" stroke="var(--ink)" strokeWidth={8} strokeDasharray={`${rightLen} ${c}`} />
        {wrong > 0 && <circle cx={50} cy={50} r={r} fill="none" stroke="var(--coral)" strokeWidth={8} strokeDasharray={`${wrongLen} ${c}`} strokeDashoffset={-rightLen} />}
      </svg>
      <span className="flex flex-col items-center">
        <strong className="font-display text-[60px] leading-none font-extrabold tabular">{right}</strong>
        <span className="pt-1 text-[14px] font-bold">out of {total}</span>
      </span>
    </div>
  );
}
