import type { CSSProperties, ReactNode } from "react";
import { Icon, type Glyph } from "@/components/ui/icon";
import { QA, Wordmark } from "./brand";
import { LINKS, PARTNER_NAIRA, PREMIUM_NAIRA, naira } from "./content";
import { Phone, ScreenBoard, ScreenCard, ScreenDaily, ScreenExplain, ScreenQuestion, ScreenResult, ScreenStack, ScreenStreak } from "./phone";
import { Arrow, BTN, Label, Words, Wrap } from "./ui";

/*
 * Sections of the www home page. Server components: the motion is CSS (site.css) plus the data
 * attributes SiteMotion reads. Every fact here is already on the site; names and scores inside the
 * phones are examples, and the phones say so to screen readers.
 */

const v = (o: Record<string, string | number>) => o as CSSProperties;

/* ───────────────────────── Hero ───────────────────────── */

function HeroTile({ tone, d, rot, children }: { tone: string; d: number; rot: number; children: ReactNode }) {
  return (
    <span className={`s-itile ${tone}`} style={v({ "--d": `${d}ms`, "--rot": `${rot}deg` })} aria-hidden>
      {children}
    </span>
  );
}

function W({ i, children }: { i: number; children: string }) {
  return (
    <span className="s-w">
      <span style={v({ "--i": i })}>{children}</span>
    </span>
  );
}

export function HomeHero() {
  const svg = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <section className="s-hero" aria-labelledby="hero-title">
      <div className="s-ghost" aria-hidden>
        <Wordmark id="s-ghost-clip" wedge="currentColor" />
      </div>
      <Wrap className="flex flex-col items-center text-center">
        <a href="#paths" className="s-eyebrow s-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink" style={v({ "--d": "0ms" })}>
          <span className="s-dot" aria-hidden />
          Live at University of Ilorin
          <span className="hidden text-ink3 sm:inline">· JAMB, ICAN and CIPM opening</span>
        </a>

        <h1 id="hero-title" className="s-h1 mx-auto max-w-[11.5em] pt-7 text-ink lg:pt-9">
          <span className="whitespace-nowrap">
          <W i={0}>Past</W>{" "}
          <HeroTile tone="bg-sun" d={260} rot={-8}>
            <svg {...svg}><path d="M6.5 3h8l3.5 3.5V20a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM9 11h6M9 15h4" /></svg>
          </HeroTile>
          </span>{" "}
          <W i={1}>questions,</W>{" "}
          <span className="whitespace-nowrap">
          <W i={2}>real</W>{" "}
          <HeroTile tone="bg-sky" d={420} rot={6}>
            <svg {...svg}>
              <circle cx="12" cy="13.5" r="7.5" />
              <path d="M9.5 2.5h5M12 2.5V6" />
              <path className="s-hand" d="M12 13.5V9.2" />
            </svg>
          </HeroTile>
          </span>{" "}
          <span className="whitespace-nowrap">
          <W i={3}>exam</W>{" "}
          <HeroTile tone="bg-mint" d={560} rot={-5}>
            <svg {...svg} strokeWidth={2.8}><path className="s-tickmark" pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </HeroTile>
          </span>{" "}
          <W i={4}>conditions.</W>
        </h1>

        <p className="s-in max-w-[600px] pt-6 text-[18px] leading-relaxed text-ink2 lg:pt-8 lg:text-[21px]" style={v({ "--d": "420ms" })}>
          University exams, JAMB, ICAN and CIPM. Practise on a real CBT clock, with every answer explained by a person.
        </p>
        <div className="s-in flex w-full flex-col gap-3 pt-7 sm:w-auto sm:flex-row" style={v({ "--d": "520ms" })}>
          <a href={LINKS.start} className={`${BTN.primary} px-7`}>
            Start practising <Arrow />
          </a>
          <a href={LINKS.book} className={BTN.secondary}>
            Book a session
          </a>
        </div>
        <ul className="s-in flex flex-wrap justify-center gap-x-6 gap-y-2 pt-6 text-[14px] font-semibold text-ink3" style={v({ "--d": "620ms" })}>
          {(
            [
              ["check", "Free to start, no card needed"],
              ["offline", "Works with no data"],
              ["bulb", "Checked by a person"],
            ] as [Glyph, string][]
          ).map(([g, t]) => (
            <li key={t} className="flex items-center gap-1.5">
              <Icon name={g} size={16} weight={2.2} />
              {t}
            </li>
          ))}
        </ul>
      </Wrap>
      <Fan />
    </section>
  );
}

/* ───────────────────────── Phone fan ───────────────────────── */

const FAN: { label: string; screen: ReactNode }[] = [
  { label: "A flashcard from BIO 101 notes", screen: <ScreenCard /> },
  { label: "A GST 111 leaderboard, with example names", screen: <ScreenBoard /> },
  { label: "A result: 38 out of 50 in MTH 101, with the weakest topics", screen: <ScreenResult /> },
  { label: "A GST 111 question on the CBT clock, with option B picked", screen: <ScreenQuestion /> },
  { label: "An explanation: why isn't it B?", screen: <ScreenExplain /> },
  { label: "A 7-day streak with a freeze ready", screen: <ScreenStreak /> },
  { label: "The daily challenge: 10 questions in 8 minutes", screen: <ScreenDaily /> },
];

function Fan() {
  return (
    <div className="s-fan-wrap" aria-label="Screens from the IntelQA app" role="group">
      <div className="s-fan-stage">
        <span className="s-fan-ground" aria-hidden />
        <div className="s-fan" data-tilt>
          {FAN.map((f, n) => {
            const i = n - 3;
            return (
              <div key={f.label} className="s-fan-slot" style={v({ "--i": i, "--k": Math.abs(i) })} data-far={Math.abs(i) === 3 ? "" : undefined}>
                <Phone label={f.label}>{f.screen}</Phone>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Marquee ───────────────────────── */

const PREP = ["University of Ilorin", "JAMB UTME", "ICAN", "CIPM", "MTH 101", "BIO 101", "CHM 107", "GST 111", "Use of English"];

function Wedge() {
  return (
    <svg viewBox="156 93 59 27" width={26} height={12} className="flex-none" aria-hidden>
      <path d={QA.wedge} fill="#ff6945" />
    </svg>
  );
}

export function Marquee() {
  const row = (hidden?: boolean) => (
    <ul className="flex flex-none items-center" aria-hidden={hidden || undefined}>
      {PREP.map((p) => (
        <li key={p} className="flex items-center gap-8 pr-8 text-[28px] font-bold tracking-[-0.03em] whitespace-nowrap text-ink lg:gap-12 lg:pr-12 lg:text-[44px]">
          {p}
          <Wedge />
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-labelledby="prep-title" className="pt-6 pb-14 lg:pt-4 lg:pb-24">
      <p id="prep-title" className="pb-6 text-center text-[14px] font-bold text-ink3 lg:pb-8">
        What students prepare for on IntelQA
      </p>
      <div className="s-marquee">
        <div className="s-marquee-track">
          {row()}
          {row(true)}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Two-tone statement ───────────────────────── */

const SAY_INK = "Past questions shouldn't be this hard to find.";
const SAY_GREY =
  "They sit in WhatsApp groups as blurry photos, in a senior's folder, or in a pamphlet with half the answers wrong. IntelQA puts them in one place, set out like the exam, on the same clock, with every answer explained by a person.";

export function Statement() {
  const grey = SAY_GREY.split(" ");
  return (
    <section aria-label="Why IntelQA" className="py-16 lg:py-32">
      <Wrap>
        <p
          className="s-statement max-w-[1100px] text-[30px] leading-[1.12] font-bold tracking-[-0.035em] sm:text-[40px] lg:text-[60px] lg:leading-[1.06]"
          data-progress="view"
          style={v({ "--n": grey.length })}
        >
          <span className="text-ink">{SAY_INK}</span>{" "}
          {grey.map((w, i) => (
            <span key={i} className="s-sw s-sw-grey text-ink3" style={v({ "--i": i })}>
              {w}{" "}
            </span>
          ))}
        </p>
      </Wrap>
    </section>
  );
}

/* ───────────────────────── Bento features ───────────────────────── */

function TileText({ title, children, light }: { title: string; children: ReactNode; light?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className={`text-[20px] font-bold tracking-[-0.015em] lg:text-[22px] ${light ? "text-white" : "text-ink"}`}>{title}</h3>
      <p className={`text-[15.5px] leading-relaxed ${light ? "text-white/70" : "text-ink3"}`}>{children}</p>
    </div>
  );
}

function ClockTile() {
  const cell = (c: number) => (c < 22 ? (c === 7 || c === 15 ? "flag" : "done") : c === 22 ? "now" : "todo");
  return (
    <div className="s-tile s-tile-deep flex flex-col gap-7 p-6 sm:p-8 md:col-span-2 lg:row-span-2 lg:p-10" data-live data-reveal="up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-bold text-sky">MTH 101 · Exam prep</span>
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-white/60">
          <Icon name="stopwatch" size={16} /> Time left
        </span>
      </div>
      <div className="text-[clamp(76px,21vw,156px)] leading-[0.85] font-[750] tracking-[-0.055em] text-white tabular" data-clock="2700" aria-label="45 minutes on the clock">
        45:00
      </div>
      <div className="flex flex-col gap-3">
        <div className="s-cells grid grid-cols-10 gap-1.5 sm:gap-2" data-reveal="" aria-hidden>
          {Array.from({ length: 50 }, (_, c) => (
            <span key={c} className="s-cell" data-s={cell(c)} style={v({ "--c": c })} />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12.5px] font-semibold text-white/60" aria-hidden>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-sky" /> Answered</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] bg-sun" /> Flagged</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[3px] ring-2 ring-white ring-inset" /> Current</span>
        </div>
      </div>
      <div className="mt-auto">
        <TileText title="A real CBT clock" light>
          Same number of questions, same time, same marking as the paper you will sit. Flag what you are unsure of and jump around with the question grid, like the CBT centre.
        </TileText>
      </div>
    </div>
  );
}

function CheckTile() {
  const opts = [
    ["A", "Nitrogen"],
    ["B", "Argon"],
    ["C", "Oxygen"],
    ["D", "Chlorine"],
  ];
  return (
    <div className="s-tile flex flex-col gap-7 p-6 sm:p-8 md:col-span-2 lg:flex-row lg:items-center lg:gap-10" data-live data-reveal="up" style={v({ "--d": "90ms" })}>
      <div className="lg:order-2 lg:flex-1">
        <TileText title="Checked by a person">A course rep or tutor checks every question and answer before you see it. Spot something wrong? Report it from the question and we fix it.</TileText>
      </div>
      <div className="s-loop relative mx-auto w-full max-w-[340px] rounded-[20px] bg-surface p-4 shadow-[var(--s-lift)] lg:order-1 lg:mx-0 lg:w-[56%] lg:flex-none" aria-hidden>
        <p className="text-[11px] font-bold text-ink3">CHM 107 · Question 3</p>
        <p className="pt-1 pb-3 text-[15px] font-bold text-ink">Which of these is a noble gas?</p>
        <div className="flex flex-col gap-1.5">
          {opts.map(([l, t]) => (
            <span key={l} className={`s-check-opt flex items-center gap-2.5 rounded-[12px] border-[1.5px] border-line px-3 py-2 text-[13.5px] text-ink`}>
              <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px] border-ink3 text-[10px] font-bold">{l}</span>
              {t}
              {l === "B" && (
                <>
                  <span className="s-layer s-check-sel gap-2.5 bg-sky px-3 text-navy">
                    <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-navy text-[10px] font-bold text-white">B</span>
                    Argon
                  </span>
                  <span className="s-layer s-check-ok gap-2.5 bg-ok-tint px-3 text-ink ring-[1.5px] ring-ok">
                    <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-ok text-white"><Icon name="check" size={12} weight={2.8} /></span>
                    Argon
                    <span className="ml-auto text-[11px] font-bold text-ok-text">Right answer</span>
                  </span>
                  <span className="s-check-finger absolute top-1/2 right-10 -mt-4 h-8 w-8 rounded-full border-2 border-white bg-navy/35 shadow-[0_4px_12px_rgba(12,41,71,.35)]" />
                </>
              )}
            </span>
          ))}
        </div>
        <span className="s-check-stamp absolute -top-3 -right-2 flex items-center gap-1.5 rounded-[10px] border-[2.5px] border-ok bg-surface px-2.5 py-1.5 text-[12px] font-extrabold tracking-[0.02em] text-ok-text shadow-[0_6px_16px_-8px_rgba(0,0,0,.35)]">
          <Icon name="check" size={14} weight={3} /> Checked by a tutor
        </span>
      </div>
    </div>
  );
}

function StreakTile() {
  return (
    <div className="s-tile flex flex-col gap-6 p-6 sm:p-7" data-live data-reveal="up" style={v({ "--d": "120ms" })}>
      <div className="flex items-center gap-4" aria-hidden>
        <span className="flex h-[92px] w-[92px] items-center justify-center rounded-[26px] bg-[#ffe3da]">
          <svg viewBox="0 0 24 24" width={62} height={62} className="s-flame s-loop" overflow="visible">
            <path className="f1" fill="#ff6945" d="M12 22.5a7 7 0 0 0 7-7c0-4.9-4.3-7.6-5.4-13-2.7 2.2-4.3 4.9-4.3 8.1-1.1 0-2.2-1.1-2.5-2.5C5.5 9.7 5 12.5 5 15.5a7 7 0 0 0 7 7z" />
            <path className="f2" fill="#ffd96e" d="M12 21a3.8 3.8 0 0 0 3.8-3.8c0-2.6-2.2-4-2.9-6.9-1.5 1.2-2.4 2.9-2.4 4.7-.6 0-1.2-.6-1.3-1.3-.6.9-1 2.2-1 3.5A3.8 3.8 0 0 0 12 21z" />
            <path className="f3" fill="#fff6de" d="M12 20.4a1.7 1.7 0 0 0 1.7-1.7c0-1.2-.9-1.8-1.2-3.1-.7.6-1.1 1.3-1.1 2.1-.3 0-.6-.3-.6-.6-.3.4-.5 1-.5 1.6a1.7 1.7 0 0 0 1.7 1.7z" />
          </svg>
        </span>
        <span className="flex flex-col">
          <strong className="text-[52px] leading-none font-[750] tracking-[-0.05em] text-ink">7</strong>
          <span className="text-[14px] font-bold text-ink3">days in a row</span>
        </span>
      </div>
      <div className="s-days flex gap-1.5" data-reveal="" aria-hidden>
        {[0, 1, 2, 3, 4, 5, 6].map((c) => (
          <span key={c} className="flex h-7 flex-1 items-center justify-center rounded-full bg-coral text-white" style={v({ "--c": c })}>
            <Icon name="check" size={12} weight={3} />
          </span>
        ))}
      </div>
      <div className="mt-auto">
        <TileText title="Streaks with freezes">Miss a day, keep your streak. You earn a freeze every 7 days.</TileText>
      </div>
    </div>
  );
}

function FlashTile() {
  return (
    <div className="s-tile flex flex-col gap-6 p-6 sm:p-7" data-live data-reveal="up" style={v({ "--d": "180ms" })}>
      <div className="s-flip s-loop h-[150px] px-2 pt-1" aria-hidden>
        <div className="s-flip-in">
          <div className="s-flip-face flex flex-col justify-between border-[1.5px] border-line bg-surface p-4 shadow-[var(--s-lift)]">
            <span className="flex justify-between text-[11px] font-bold text-ink3">
              <span>BIO 101</span>
              <span className="s-hint-mouse">Hover to flip</span>
              <span className="s-hint-touch">Flips by itself</span>
            </span>
            <span className="text-[17px] leading-snug font-bold text-ink">What does the mitochondrion make for the cell?</span>
          </div>
          <div className="s-flip-face s-flip-back flex flex-col justify-between bg-navy p-4 text-white">
            <span className="text-[11px] font-bold text-sky">Answer</span>
            <span className="text-[17px] leading-snug font-bold">ATP, the energy the cell runs on.</span>
            <span className="flex gap-1 text-[10px] font-bold">
              {["Forgot", "Hard", "Good", "Easy"].map((x) => (
                <span key={x} className="flex-1 rounded-[7px] bg-white/12 py-1 text-center">{x}</span>
              ))}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-auto">
        <TileText title="Flashcards">Cards from your course notes that come back just before you forget them.</TileText>
      </div>
    </div>
  );
}

function OfflineTile() {
  return (
    <div className="s-tile flex flex-col gap-6 p-6 sm:p-7" data-live data-reveal="up" style={v({ "--d": "0ms" })}>
      <div className="s-loop flex flex-col gap-2.5" aria-hidden>
        <div className="flex flex-col gap-2.5 rounded-[18px] bg-surface p-3.5 shadow-[var(--s-lift)]">
          <span className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-sky text-navy"><Icon name="paper" size={18} /></span>
            <span className="flex flex-1 flex-col">
              <strong className="text-[13.5px] text-ink">MTH 101, 2023 exam</strong>
              <span className="grid text-[12px] text-ink3">
                <span className="s-dl-a [grid-area:1/1]">Downloading…</span>
                <span className="s-dl-b flex items-center gap-1 font-bold text-ok-text [grid-area:1/1]"><Icon name="check" size={12} weight={2.8} /> Saved · 200 KB</span>
              </span>
            </span>
          </span>
          <span className="block h-[5px] overflow-hidden rounded-full bg-raised2"><span className="s-dl-bar block h-full rounded-full bg-ink" /></span>
        </div>
        <div className="flex items-center gap-3 rounded-[18px] bg-surface px-3.5 py-3 shadow-[var(--s-lift)]">
          <Icon name="offline" size={18} />
          <span className="grid flex-1 text-[13px] font-bold text-ink">
            <span className="s-off-a [grid-area:1/1]">Mobile data on</span>
            <span className="s-off-b [grid-area:1/1]">Data off, still works</span>
          </span>
          <span className="relative h-6 w-11 rounded-full bg-raised2">
            <span className="s-off-knob absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-ink shadow" />
          </span>
        </div>
      </div>
      <div className="mt-auto">
        <TileText title="Works with no data">Download a course once. About 200 KB a paper, then practise anywhere.</TileText>
      </div>
    </div>
  );
}

function RanksTile() {
  const r = 44;
  const c = 2 * Math.PI * r;
  const len = c / 3 - 10;
  return (
    <div className="s-tile flex flex-col gap-6 p-6 sm:p-7" data-reveal="up" style={v({ "--d": "70ms" })}>
      <div className="s-segs flex items-center gap-4" data-reveal="" aria-hidden>
        <span className="relative flex h-[104px] w-[104px] flex-none items-center justify-center">
          <svg viewBox="0 0 104 104" width={104} height={104} className="absolute inset-0">
            {[0, 1, 2].map((k) => (
              <g key={k} transform={`rotate(${-90 + k * 120 + 5} 52 52)`}>
                <circle cx="52" cy="52" r={r} fill="none" stroke="var(--raised2)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${len} ${c}`} />
                <circle className="s-seg" cx="52" cy="52" r={r} fill="none" stroke={["#9cdbff", "#b1e4ca", "#ffd96e"][k]} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${len} ${c}`} style={v({ "--len": len, "--c": k })} />
              </g>
            ))}
          </svg>
          <span className="flex flex-col items-center">
            <strong className="text-[30px] leading-none font-[750] tracking-[-0.04em] text-ink">3</strong>
            <span className="text-[10px] font-bold text-ink3">ranked tests</span>
          </span>
        </span>
        <span className="s-onboard flex items-center gap-2 rounded-[14px] bg-sky px-3 py-2 text-[13px] font-bold text-navy">
          <Icon name="board" size={16} /> You&apos;re on the board
        </span>
      </div>
      <div className="mt-auto">
        <TileText title="Ranks that mean something">Three ranked tests to join a board, and your best recent scores decide your place.</TileText>
      </div>
    </div>
  );
}

function DailyTile() {
  return (
    <div className="s-tile flex flex-col gap-6 p-6 sm:p-7" data-reveal="up" style={v({ "--d": "140ms" })}>
      <div className="px-1 pt-2" aria-hidden>
        <div className="s-ticket relative flex rounded-[18px] bg-sun text-navy shadow-[0_14px_30px_-16px_rgba(12,41,71,.5)]">
          <div className="flex flex-1 flex-col gap-2 p-4">
            <span className="flex items-center gap-1.5 text-[11px] font-bold"><Icon name="calendar" size={14} /> Today</span>
            <strong className="text-[19px] leading-tight font-[750] tracking-[-0.02em]">10 questions, 8 minutes</strong>
            <span className="text-[11.5px] font-semibold">Same for everyone · Free</span>
          </div>
          <div className="s-ticket-stub relative flex w-[62px] flex-none items-center justify-center rounded-r-[18px] border-l-2 border-dashed border-navy/25 bg-sun">
            <Icon name="play" size={22} fill="currentColor" />
          </div>
          <span className="absolute top-[-9px] right-[53px] h-[18px] w-[18px] rounded-full bg-[var(--s-card)]" />
          <span className="absolute right-[53px] bottom-[-9px] h-[18px] w-[18px] rounded-full bg-[var(--s-card)]" />
        </div>
      </div>
      <div className="mt-auto">
        <TileText title="A challenge every day">10 questions, 8 minutes, the same for everyone. It&apos;s free.</TileText>
      </div>
    </div>
  );
}

function AskTile() {
  return (
    <div className="s-tile flex flex-col gap-6 p-6 sm:p-7" data-live data-reveal="up" style={v({ "--d": "210ms" })}>
      <div className="s-loop flex flex-col gap-2 text-[13px]" aria-hidden>
        <span className="s-ask-q self-end rounded-[16px] rounded-br-[5px] bg-navy px-3.5 py-2 font-semibold text-white">Why is it 2⁷ and not 2¹²?</span>
        <span className="grid">
          <span className="s-ask-typing flex items-center gap-1 self-start justify-self-start rounded-[16px] rounded-bl-[5px] bg-surface px-3.5 py-3 text-ink3 shadow-[var(--s-lift)] [grid-area:1/1]">
            <i /> <i /> <i />
          </span>
          <span className="s-ask-a self-start rounded-[16px] rounded-bl-[5px] bg-surface px-3.5 py-2 text-ink shadow-[var(--s-lift)] [grid-area:1/1]">
            Same base, so you add the powers: 3 + 4 = 7.
          </span>
        </span>
      </div>
      <div className="mt-auto">
        <TileText title="Ask when you are stuck">Still confused after the explanation? Ask about that question and get a clear answer.</TileText>
      </div>
    </div>
  );
}

export function Bento() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-24 py-14 lg:py-24">
      <Wrap>
        <div className="flex flex-col justify-between gap-6 pb-10 lg:flex-row lg:items-end lg:pb-14" data-reveal="up">
          <div className="flex max-w-[760px] flex-col gap-5">
            <Label>Features</Label>
            <h2 id="features-title" className="text-[38px] leading-[1.02] font-[750] tracking-[-0.045em] text-ink sm:text-[46px] lg:text-[64px]">
              <Words text="Built for how you study" />
            </h2>
            <p className="max-w-[600px] text-[18px] leading-relaxed text-ink2 lg:text-[20px]">
              Everything is made for cheap phones, slow networks and the exam that&apos;s coming whether you are ready or not.
            </p>
          </div>
          <a href={LINKS.features} className={`${BTN.secondary} self-start lg:self-auto`}>
            All features <Arrow />
          </a>
        </div>
        <div className="grid gap-3 sm:gap-4 md:grid-cols-2 lg:grid-cols-4">
          <ClockTile />
          <CheckTile />
          <StreakTile />
          <FlashTile />
          <OfflineTile />
          <RanksTile />
          <DailyTile />
          <AskTile />
        </div>
      </Wrap>
    </section>
  );
}

/* ───────────────────────── Pinned story ───────────────────────── */

const STORY = [
  { n: "01", title: "Answer on the clock", body: "Flag what you are unsure of and jump around with the question grid, like the CBT centre." },
  { n: "02", title: "See where you stand", body: "Your score, your time, the XP you earned, and your topics from weakest to strongest." },
  { n: "03", title: "Learn why", body: "Every wrong answer tells you why it's wrong and how to get it next time." },
];

export function Story() {
  return (
    <section className="s-story" data-progress="pin" data-steps="3" data-step="0" aria-labelledby="story-title">
      <div className="s-story-pin">
        <Wrap className="grid w-full items-center gap-6 pt-[84px] lg:grid-cols-[1fr_auto] lg:gap-16 lg:pt-16">
          <div className="flex flex-col gap-4 lg:gap-8">
            <Label className="hidden sm:inline-flex">What a session looks like</Label>
            <h2 id="story-title" className="text-[34px] leading-[1.02] font-[750] tracking-[-0.045em] text-ink sm:text-[46px] lg:text-[64px]" style={{ textWrap: "balance" }} data-reveal="">
              <Words text="Sit it. See your score. Learn why." />
            </h2>
            <p className="hidden max-w-[460px] text-[18px] leading-relaxed text-ink2 lg:block">This is the real app, drawn from the same parts students use every day.</p>
            <div className="flex gap-6 lg:pt-2">
              <span className="relative hidden w-[2px] flex-none rounded-full bg-line lg:block" aria-hidden>
                <span className="s-story-rail absolute inset-0 rounded-full bg-ink" />
              </span>
              <ol className="s-story-steps flex-1 lg:flex lg:flex-col lg:gap-9">
                {STORY.map((s, k) => (
                  <li key={s.n} className="s-story-step flex gap-4" data-k={k}>
                    <span className="pt-1 text-[14px] font-bold text-ink3 tabular">{s.n}</span>
                    <span className="flex flex-col gap-1">
                      <strong className="text-[20px] font-bold tracking-[-0.015em] text-ink lg:text-[24px]">{s.title}</strong>
                      <span className="max-w-[420px] text-[15.5px] leading-relaxed text-ink3 lg:text-[17px]">{s.body}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <span className="relative block h-[3px] overflow-hidden rounded-full bg-line lg:hidden" aria-hidden>
              <span className="s-story-rail-x absolute inset-0 rounded-full bg-ink" />
            </span>
          </div>
          <div className="relative flex justify-center lg:px-16 lg:py-10">
            <span className="absolute inset-0 -z-10 hidden rounded-[48px] bg-[var(--s-wash)] lg:block" aria-hidden />
            <span className="absolute top-1/2 left-1/2 -z-10 hidden h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--s-glass-line)] lg:block" aria-hidden />
            <div className="s-story-phone">
              <Phone label="The app, step by step: a question on the clock, then your score, then the explanation">
                <ScreenStack>
                  {[<ScreenQuestion key="q" />, <ScreenResult key="r" />, <ScreenExplain key="e" />]}
                </ScreenStack>
              </Phone>
            </div>
          </div>
        </Wrap>
      </div>
    </section>
  );
}

/* ───────────────────────── Three paths ───────────────────────── */

function Chip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-[12px] bg-white px-3 py-2 text-[13px] font-bold text-navy shadow-[0_10px_22px_-12px_rgba(12,41,71,.45)] ${className}`}>{children}</span>;
}

const PATHS: { glyph: Glyph; tone: string; title: string; status: string; live?: boolean; body: string; points: string[]; art: ReactNode }[] = [
  {
    glyph: "building",
    tone: "bg-sky",
    title: "University",
    status: "Live at University of Ilorin",
    live: true,
    body: "Past papers for your 100-level courses, set out the way your department sets them.",
    points: ["CA, test and exam papers", "Ranks for each course", "Quizzes made by course reps"],
    art: (
      <>
        <Chip className="absolute top-7 left-6 -rotate-6">MTH 101</Chip>
        <Chip className="absolute top-14 right-7 rotate-[5deg]">GST 111</Chip>
        <Chip className="absolute bottom-7 left-1/2 -translate-x-1/2 rotate-[-2deg]">BIO 101 · CHM 107</Chip>
      </>
    ),
  },
  {
    glyph: "target",
    tone: "bg-mint",
    title: "JAMB (UTME)",
    status: "Opening now",
    body: "Use of English and your three subjects, on a clock that runs like the real UTME.",
    points: ["Practise by subject or the full paper", "Count down to your exam date", "A board for everyone writing UTME"],
    art: (
      <>
        <Chip className="absolute top-7 left-6 -rotate-3">Use of English</Chip>
        <Chip className="absolute top-16 right-6 rotate-6">+ 3 subjects</Chip>
        <Chip className="absolute bottom-7 left-1/2 -translate-x-1/2">
          <Icon name="stopwatch" size={15} /> UTME clock
        </Chip>
      </>
    ),
  },
  {
    glyph: "award",
    tone: "bg-sun",
    title: "Professional exams",
    status: "ICAN and CIPM opening",
    body: "Papers grouped by level, from Foundation up, with your exam diet on the calendar.",
    points: ["Each paper by level", "Notes from your tutorial centre", "A board for your level"],
    art: (
      <>
        <Chip className="absolute bottom-7 left-6">Foundation</Chip>
        <Chip className="absolute bottom-[68px] left-[30%]">Skills</Chip>
        <Chip className="absolute top-7 right-6">Professional</Chip>
      </>
    ),
  },
];

export function Paths() {
  return (
    <section id="paths" aria-labelledby="paths-title" className="scroll-mt-24 py-14 lg:py-24">
      <Wrap>
        <div className="flex max-w-[820px] flex-col gap-5 pb-10 lg:pb-14" data-reveal="up">
          <Label>Who it&apos;s for</Label>
          <h2 id="paths-title" className="text-[38px] leading-[1.02] font-[750] tracking-[-0.045em] text-ink sm:text-[46px] lg:text-[64px]">
            <Words text="Pick what you are writing" />
          </h2>
          <p className="max-w-[600px] text-[18px] leading-relaxed text-ink2 lg:text-[20px]">One app, three paths. Choose yours when you sign up, and switch later in Settings if you need to.</p>
        </div>
        <ul className="grid gap-4 lg:grid-cols-3" data-reveal="stagger">
          {PATHS.map((p) => (
            <li key={p.title} className="s-path flex flex-col overflow-hidden rounded-[32px] bg-[var(--s-card)]">
              <div className={`s-path-art relative h-[190px] ${p.tone}`} aria-hidden>
                {p.art}
              </div>
              <div className="flex flex-1 flex-col gap-4 p-7 lg:p-8">
                <span className="flex items-center justify-between gap-3">
                  <span className={`s-chip flex h-12 w-12 items-center justify-center rounded-[15px] text-navy ${p.tone}`}>
                    <Icon name={p.glyph} size={24} />
                  </span>
                  <span className="flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[13px] font-bold text-ink">
                    {p.live && <span className="s-dot" aria-hidden />}
                    {p.status}
                  </span>
                </span>
                <h3 className="pt-1 text-[28px] font-[750] tracking-[-0.035em] text-ink">{p.title}</h3>
                <p className="text-[16px] leading-relaxed text-ink2">{p.body}</p>
                <ul className="flex flex-col gap-2.5 pb-2 text-[15px] text-ink">
                  {p.points.map((x) => (
                    <li key={x} className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-ink text-bg"><Icon name="check" size={12} weight={2.8} /></span>
                      {x}
                    </li>
                  ))}
                </ul>
                <a href={LINKS.start} className={`${BTN.secondary} mt-auto`} aria-label={`Start practising: ${p.title}`}>
                  Start practising <Arrow />
                </a>
              </div>
            </li>
          ))}
        </ul>
      </Wrap>
    </section>
  );
}

/* ───────────────────────── Centres band ───────────────────────── */

export function Partners() {
  return (
    <section id="centres" aria-labelledby="centres-title" className="scroll-mt-24 py-14 lg:py-24">
      <Wrap>
        <div className="relative isolate grid gap-10 overflow-hidden rounded-[32px] bg-[var(--s-deep)] p-7 text-white md:p-12 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16 lg:rounded-[44px] lg:p-20" data-reveal="scale">
          <div className="flex flex-col gap-5">
            <Label className="!text-sky">For tutorial centres</Label>
            <h2 id="centres-title" className="text-[34px] leading-[1.04] font-[750] tracking-[-0.045em] sm:text-[44px] lg:text-[56px]" style={{ textWrap: "balance" }}>
              Your students practise at home. You see where they are weak.
            </h2>
            <p className="text-[17px] leading-relaxed text-white/75 lg:text-[19px]">
              Students join through your centre&apos;s link. Those who agree to share show up on your dashboard with their scores and weak topics, so you know what to teach next.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a href={LINKS.book} className={BTN.white}>
                Book a session <Arrow />
              </a>
              <a href={LINKS.centres} className={BTN.onDeep}>
                How it works for centres
              </a>
            </div>
          </div>

          <div className="flex flex-col gap-6 rounded-[28px] bg-white/[0.06] p-6 ring-1 ring-white/10 lg:p-8">
            <div className="flex flex-col gap-1">
              <span className="text-[72px] leading-none font-[750] tracking-[-0.055em] text-sky tabular lg:text-[104px]" data-count={PARTNER_NAIRA} data-prefix="₦">
                {naira(PARTNER_NAIRA)}
              </span>
              <span className="pt-2 text-[18px] font-bold">for every student you bring who pays for Premium</span>
              <span className="text-[15px] leading-relaxed text-white/70">
                On every renewal too. Paystack sends it to your bank account automatically, and the student pays the same price.
              </span>
            </div>
            <div className="flex items-center gap-3 text-[13px]" aria-hidden>
              <span className="flex flex-none flex-col rounded-[14px] bg-white/10 px-3 py-2">
                <span className="text-white/60">Student pays</span>
                <strong className="text-[16px]">{naira(PREMIUM_NAIRA)}</strong>
              </span>
              <span className="relative h-[2px] flex-1 rounded-full bg-white/15 [container-type:inline-size]">
                <span
                  className="s-flow-coin absolute -top-[11px] left-0 flex h-6 w-6 items-center justify-center rounded-full bg-sun text-[11px] font-extrabold text-navy"
                  style={v({ "--dx": "calc(100cqw - 24px)", "--dy": "0px" })}
                >
                  ₦
                </span>
              </span>
              <span className="flex flex-none flex-col rounded-[14px] bg-sky px-3 py-2 text-navy">
                <span>Your centre</span>
                <strong className="text-[16px]">{naira(PARTNER_NAIRA)}</strong>
              </span>
            </div>
          </div>
        </div>
      </Wrap>
    </section>
  );
}
