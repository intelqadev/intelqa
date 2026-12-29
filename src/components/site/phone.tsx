import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

/*
 * A phone frame and the IntelQA screens shown inside it on the marketing site. Drawn with the app's own
 * colours and type (not screenshots). Screens always use the light theme, like a phone held up to you.
 * Names and scores on them are examples; each phone carries an accessible label saying what it shows.
 */

export function Phone({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={`s-phone ${className}`} role="img" aria-label={label}>
      <div className="s-screen">
        <span className="s-island" />
        <div className="s-status">
          <span>9:41</span>
          <span className="flex items-center gap-1">
            <svg viewBox="0 0 18 12" width={16} height={11} aria-hidden><path d="M1 11h2V8H1zM5 11h2V6H5zM9 11h2V3.5H9zM13 11h2V1h-2z" fill="currentColor" /></svg>
            <svg viewBox="0 0 26 12" width={24} height={11} aria-hidden><rect x="0.75" y="0.75" width="21" height="10.5" rx="3" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.5" /><rect x="2.5" y="2.5" width="15" height="7" rx="1.6" fill="currentColor" /><path d="M23.5 4v4" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

/** A stack of screens in one phone; the one matching `data-step` on an ancestor shows (the pinned story). */
export function ScreenStack({ children }: { children: ReactNode[] }) {
  return (
    <div className="s-stack">
      {children.map((c, i) => (
        <div key={i} className="s-stack-item" data-screen={i}>
          {c}
        </div>
      ))}
    </div>
  );
}

function Bar({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 pt-1 pb-3 text-[12px] font-bold text-ink">
      <span className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-raised"><Icon name="close" size={14} weight={2.4} /></span>
        {label}
      </span>
      {right}
    </div>
  );
}

function Opt({ l, t, state }: { l: string; t: string; state?: "on" | "ok" | "bad" }) {
  const box = state === "on" ? "bg-sky text-navy" : state === "ok" ? "border-[1.5px] border-ok bg-ok-tint" : state === "bad" ? "border-[1.5px] border-bad bg-bad-tint" : "border-[1.5px] border-line";
  const dot =
    state === "on" ? "bg-navy text-white" : state === "ok" ? "bg-ok text-white" : state === "bad" ? "bg-bad text-white" : "border-[1.5px] border-ink3 text-ink2";
  return (
    <span className={`flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-[13px] ${box}`}>
      <span className={`flex h-[22px] w-[22px] flex-none items-center justify-center rounded-full text-[10px] font-bold ${dot}`}>
        {state === "ok" ? <Icon name="check" size={12} weight={2.8} /> : state === "bad" ? <Icon name="cross" size={12} weight={2.8} /> : l}
      </span>
      <span className="flex-1">{t}</span>
    </span>
  );
}

/** E2: a question on the CBT clock, B picked. */
export function ScreenQuestion() {
  return (
    <div className="flex h-full flex-col">
      <Bar
        label="GST 111"
        right={
          <span className="flex items-center gap-1 rounded-full bg-raised px-2.5 py-1 tabular">
            <Icon name="stopwatch" size={13} weight={2.4} /> 06:14
          </span>
        }
      />
      <div className="px-4">
        <span className="block h-[5px] overflow-hidden rounded-full bg-raised2"><span className="block h-full w-[70%] rounded-full bg-ink" /></span>
        <p className="pt-4 text-[11px] font-bold text-ink3">Question 7 of 40</p>
        <p className="pt-1.5 pb-4 text-[15px] leading-snug font-bold text-ink">Choose the option nearest in meaning to &ldquo;candid&rdquo;.</p>
        <div className="flex flex-col gap-2">
          <Opt l="A" t="Hidden" />
          <Opt l="B" t="Frank" state="on" />
          <Opt l="C" t="Careless" />
          <Opt l="D" t="Polite" />
        </div>
      </div>
      <div className="mt-auto flex gap-1 px-4 pb-3">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={`h-[18px] flex-1 rounded-[5px] ${i < 6 ? "bg-sky" : i === 6 ? "border-[1.5px] border-ink" : i === 8 ? "bg-sun" : "bg-raised2"}`} />
        ))}
      </div>
      <div className="flex gap-2 px-4 pb-5">
        <span className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-line text-[13px] font-bold text-ink"><Icon name="flag" size={14} /> Flag</span>
        <span className="flex h-10 flex-[1.4] items-center justify-center rounded-[12px] bg-navy text-[13px] font-bold text-white">Next</span>
      </div>
    </div>
  );
}

/** The result ring. `fill` animates when the ring's `.s-ring` ancestor gets `.is-in` or a story step. */
export function Ring({ value, of, size = 150, stroke = 14, children }: { value: number; of: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="s-ring relative flex items-center justify-center" style={{ width: size, height: size, ["--c" as string]: c, ["--to" as string]: c * (1 - value / of) }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--raised2)" strokeWidth={stroke} />
        <circle className="s-ring-fill" cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ink)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} />
      </svg>
      {children}
    </span>
  );
}

/** F1: 38 out of 50 in MTH 101, with the chips and weakest topics. */
export function ScreenResult() {
  return (
    <div className="flex h-full flex-col">
      <Bar label="MTH 101, 2023 exam" />
      <div className="flex flex-col items-center gap-4 px-4">
        <Ring value={38} of={50}>
          <span className="flex flex-col items-center">
            <strong className="font-display text-[44px] leading-none text-ink">38</strong>
            <span className="pt-1 text-[11px] font-bold text-ink3">out of 50</span>
          </span>
        </Ring>
        <span className="flex flex-wrap justify-center gap-1.5 text-[11px] font-bold text-ink">
          <span className="rounded-[7px] bg-raised px-2 py-1">27:48 taken</span>
          <span className="rounded-[7px] bg-raised px-2 py-1">+182 XP</span>
          <span className="rounded-[7px] bg-raised px-2 py-1">1.25× streak</span>
        </span>
        <span className="flex w-full flex-col gap-2.5 pt-1">
          <span className="text-[11px] font-bold text-ink3">Weakest first</span>
          {(
            [
              ["Indices", 2, 6],
              ["Logarithms", 3, 7],
              ["Sequences", 4, 7],
            ] as const
          ).map(([t, a, b]) => (
            <span key={t} className="flex flex-col gap-1 text-[12px] text-ink">
              <span className="flex justify-between"><span>{t}</span><strong>{a} of {b}</strong></span>
              <span className="block h-[5px] overflow-hidden rounded-full bg-raised2"><span className="block h-full rounded-full bg-ink" style={{ width: `${(a / b) * 100}%` }} /></span>
            </span>
          ))}
        </span>
      </div>
      <div className="mt-auto px-4 pb-5">
        <span className="flex h-10 items-center justify-center rounded-[12px] bg-navy text-[13px] font-bold text-white">Review answers</span>
      </div>
    </div>
  );
}

/** F12: "Why isn't it B?" */
export function ScreenExplain() {
  return (
    <div className="flex h-full flex-col">
      <Bar label="Question 18" right={<span className="text-[11px] font-semibold text-ink3">MTH 101, Indices</span>} />
      <div className="flex flex-col gap-2 px-4">
        <p className="pb-1 text-[19px] font-bold text-ink">Simplify 2³ × 2⁴</p>
        <Opt l="A" t="2⁷" state="ok" />
        <Opt l="B" t="2¹²" state="bad" />
        <Opt l="C" t="4⁷" />
        <span className="mt-2 flex flex-col gap-1.5 rounded-[16px] bg-sky p-4 text-navy">
          <strong className="font-display text-[19px] tracking-[-0.02em]">Why isn&apos;t it B?</strong>
          <span className="text-[12.5px] leading-snug">B multiplies the powers. When the bases are the same, you add them.</span>
          <strong className="font-display text-[19px]">3 + 4 = 7</strong>
          <span className="flex items-center gap-1 pt-0.5 text-[11px] font-semibold"><Icon name="check" size={12} weight={2.6} /> Checked by a tutor</span>
        </span>
      </div>
      <div className="mt-auto flex gap-2 px-4 pb-5">
        <span className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border-[1.5px] border-line text-[12px] font-bold text-ink"><Icon name="chat" size={14} /> Ask</span>
        <span className="flex h-10 flex-[1.4] items-center justify-center rounded-[12px] bg-navy text-[13px] font-bold text-white">Next question</span>
      </div>
    </div>
  );
}

/** A course board with example names. */
export function ScreenBoard() {
  const rows = [
    [1, "Zainab Yusuf", 94],
    [2, "Tobi Adeyemi", 91],
    [3, "Chiamaka Obi", 89],
    [4, "Ifeanyi Okeke", 86],
    [5, "Amina Bello", 84],
  ] as const;
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pb-3">
        <p className="text-[11px] font-bold text-ink3">Leaderboard</p>
        <p className="text-[20px] font-bold text-ink">GST 111</p>
        <span className="mt-2 flex rounded-full bg-raised p-1 text-[11px] font-bold">
          <span className="flex-1 rounded-full bg-white py-1 text-center text-ink shadow-[0_1px_3px_rgba(12,41,71,.15)]">This week</span>
          <span className="flex-1 py-1 text-center text-ink3">All time</span>
        </span>
      </div>
      <div className="mx-4 flex items-end justify-center gap-2 pb-3">
        {[rows[1], rows[0], rows[2]].map(([r, n], i) => (
          <span key={r} className="flex flex-1 flex-col items-center gap-1">
            <span className={`flex h-9 w-9 items-center justify-center rounded-full text-[12px] font-bold text-navy ${["bg-mint", "bg-sun", "bg-sky"][i]}`}>{n.split(" ").map((x) => x[0]).join("")}</span>
            <span className={`flex w-full items-start justify-center rounded-t-[10px] bg-raised pt-1.5 text-[13px] font-bold text-ink ${["h-12", "h-16", "h-9"][i]}`}>{r}</span>
          </span>
        ))}
      </div>
      <div className="flex flex-col px-4">
        {rows.map(([r, n, s]) => (
          <span key={r} className="flex items-center gap-3 border-b border-line2 py-2 text-[13px] text-ink">
            <span className="w-3 font-bold text-ink3">{r}</span>
            <span className="flex-1 font-semibold">{n}</span>
            <span className="font-bold tabular">{s}</span>
          </span>
        ))}
        <span className="mt-2 flex items-center gap-3 rounded-[12px] bg-sky px-3 py-2 text-[13px] text-navy">
          <span className="font-bold">12</span>
          <span className="flex-1 font-bold">You</span>
          <span className="font-bold tabular">78</span>
        </span>
      </div>
    </div>
  );
}

/** Streak: 7 days, the 1.25× XP that comes with it, and a freeze. */
export function ScreenStreak() {
  return (
    <div className="flex h-full flex-col items-center px-4">
      <p className="self-start text-[11px] font-bold text-ink3">Your streak</p>
      <span className="relative mt-5 flex h-[120px] w-[120px] items-center justify-center rounded-full bg-[#fff1ec]">
        <svg viewBox="0 0 24 24" width={74} height={74} aria-hidden>
          <path d="M12 22.5a7 7 0 0 0 7-7c0-4.9-4.3-7.6-5.4-13-2.7 2.2-4.3 4.9-4.3 8.1-1.1 0-2.2-1.1-2.5-2.5C5.5 9.7 5 12.5 5 15.5a7 7 0 0 0 7 7z" fill="#ff6945" />
          <path d="M12 21a3.8 3.8 0 0 0 3.8-3.8c0-2.6-2.2-4-2.9-6.9-1.5 1.2-2.4 2.9-2.4 4.7-.6 0-1.2-.6-1.3-1.3-.6.9-1 2.2-1 3.5A3.8 3.8 0 0 0 12 21z" fill="#ffd96e" />
        </svg>
      </span>
      <strong className="pt-4 font-display text-[40px] leading-none text-ink">7 days</strong>
      <span className="pt-1.5 text-[12px] font-semibold text-ink2">1.25× XP on every answer</span>
      <span className="mt-5 grid w-full grid-cols-7 gap-1.5">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="flex flex-col items-center gap-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-coral text-white"><Icon name="check" size={13} weight={2.8} /></span>
            <span className="text-[10px] font-bold text-ink3">{d}</span>
          </span>
        ))}
      </span>
      <span className="mt-5 flex w-full items-center gap-3 rounded-[14px] bg-sky-tint px-3 py-2.5 text-navy">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white"><Icon name="snow" size={16} /></span>
        <span className="flex flex-col">
          <strong className="text-[12px]">1 freeze ready</strong>
          <span className="text-[11px]">Covers a day you miss</span>
        </span>
      </span>
    </div>
  );
}

/** A flashcard from BIO 101 notes, with the four review buttons. */
export function ScreenCard() {
  return (
    <div className="flex h-full flex-col px-4">
      <span className="flex items-center justify-between pb-3 text-[11px] font-bold text-ink3">
        <span>BIO 101 · Cell biology</span>
        <span>4 of 20</span>
      </span>
      <span className="relative flex-1">
        <span className="absolute inset-x-3 top-3 bottom-[-6px] rounded-[18px] bg-raised2" />
        <span className="absolute inset-0 flex flex-col justify-between rounded-[18px] border-[1.5px] border-line bg-white p-4 shadow-[0_10px_24px_-14px_rgba(12,41,71,.4)]">
          <span className="text-[10px] font-bold text-ink3">Question</span>
          <span className="text-[18px] leading-snug font-bold text-ink">What does the mitochondrion make for the cell?</span>
          <span className="text-center text-[11px] font-semibold text-ink3">Tap to see the answer</span>
        </span>
      </span>
      <span className="grid grid-cols-4 gap-1.5 pt-5 pb-5 text-[11px] font-bold">
        <span className="rounded-[10px] bg-bad-tint py-2 text-center text-bad-text">Forgot</span>
        <span className="rounded-[10px] bg-hl-tint py-2 text-center text-flag-text">Hard</span>
        <span className="rounded-[10px] bg-sky-tint py-2 text-center text-navy">Good</span>
        <span className="rounded-[10px] bg-ok-tint py-2 text-center text-ok-text">Easy</span>
      </span>
    </div>
  );
}

/** The daily challenge card: 10 questions, 8 minutes, the same for everyone. */
export function ScreenDaily() {
  return (
    <div className="flex h-full flex-col px-4">
      <p className="text-[11px] font-bold text-ink3">Today</p>
      <p className="text-[20px] font-bold text-ink">Daily challenge</p>
      <span className="mt-4 flex flex-col gap-4 rounded-[20px] bg-sun p-4 text-navy">
        <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-white/70"><Icon name="calendar" size={22} /></span>
        <span className="font-display text-[26px] leading-[1.05] tracking-[-0.02em]">10 questions,<br />8 minutes</span>
        <span className="text-[12px] font-semibold">The same 10 for everyone in GST 111. Free every day.</span>
        <span className="flex h-10 items-center justify-center rounded-[12px] bg-navy text-[13px] font-bold text-white">Start</span>
      </span>
      <span className="mt-4 flex flex-col gap-2">
        {[
          ["Quick drill", "10 in 8 minutes", "zap"],
          ["Exam simulation", "The full paper", "stopwatch"],
        ].map(([t, s, g]) => (
          <span key={t} className="flex items-center gap-3 rounded-[14px] bg-raised px-3 py-2.5 text-ink">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white"><Icon name={g} size={16} /></span>
            <span className="flex flex-1 flex-col">
              <strong className="text-[12.5px]">{t}</strong>
              <span className="text-[11px] text-ink3">{s}</span>
            </span>
            <Icon name="chevR" size={14} />
          </span>
        ))}
      </span>
    </div>
  );
}
