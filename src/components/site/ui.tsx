import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Icon, type Glyph } from "@/components/ui/icon";
import { QaMark } from "./brand";

/*
 * Building blocks for the IntelQA marketing site. Server components only: plain HTML and CSS. Motion comes from
 * site.css and the data-reveal attributes that SiteMotion (motion.tsx) watches.
 */

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-bg";
const base = `s-btn inline-flex h-[52px] items-center justify-center gap-2 rounded-full px-6 text-[16px] font-bold whitespace-nowrap ${ring}`;

/** Link styles that match the kit's buttons. `navy` and `white` are for sky panels (fixed colours in both themes). */
export const BTN = {
  primary: `${base} bg-accent text-on-accent hover:bg-accent-hover focus-visible:ring-ink`,
  secondary: `${base} border-[1.5px] border-line bg-surface text-ink hover:bg-raised focus-visible:ring-ink`,
  quiet: `${base} px-4 text-ink hover:bg-raised focus-visible:ring-ink`,
  sky: `${base} bg-sky text-navy hover:bg-sky-hover focus-visible:ring-ink`,
  navy: `${base} bg-navy text-white hover:bg-[#1b3a5c] focus-visible:ring-navy`,
  white: `${base} bg-white text-navy hover:bg-[#e6ebf0] focus-visible:ring-navy`,
  onSky: `${base} px-4 text-navy hover:bg-white/40 focus-visible:ring-navy`,
  /** Outline button on the deep navy panels. */
  onDeep: `${base} border-[1.5px] border-white/25 text-white hover:bg-white/10 focus-visible:ring-white`,
} as const;

export const LINK = `rounded-[6px] font-bold text-ink underline decoration-line decoration-2 underline-offset-4 transition-[text-decoration-color] duration-300 hover:decoration-ink ${ring} focus-visible:ring-ink`;

/** The arrow that nudges right when its button is hovered. */
export function Arrow({ size = 18 }: { size?: number }) {
  return (
    <span className="s-arrow inline-flex">
      <Icon name="arrowR" size={size} weight={2.3} />
    </span>
  );
}

/** Page width: ~1200px of content, 22px gutters on phones. */
export function Wrap({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1280px] px-[22px] md:px-10 ${className}`}>{children}</div>;
}

/** Splits a heading into words that rise one after another (on load in a hero, on scroll elsewhere). */
export function Words({ text, delay = 0 }: { text: string; delay?: number }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="s-w">
            <span style={{ "--i": i, "--d": `${delay}ms` } as CSSProperties}>{w}</span>
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  );
}

/** Small label above a section heading: a coral dot and a few words. */
export function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-[14px] font-bold text-ink3 ${className}`}>
      <span className="h-[7px] w-[7px] rounded-full bg-coral" aria-hidden />
      {children}
    </span>
  );
}

/** A page section with an optional small label, heading and intro. Headings rise in on scroll. */
export function Section({
  id,
  label,
  title,
  intro,
  children,
  className = "",
  center,
}: {
  id?: string;
  label?: string;
  title?: ReactNode;
  intro?: ReactNode;
  children?: ReactNode;
  className?: string;
  center?: boolean;
}) {
  const hid = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={title ? hid : undefined} className={`scroll-mt-24 py-14 lg:py-24 ${className}`}>
      <Wrap>
        {(label || title || intro) && (
          <div data-reveal="up" className={`flex max-w-[820px] flex-col gap-5 pb-10 lg:pb-14 ${center ? "mx-auto items-center text-center" : ""}`}>
            {label && <Label>{label}</Label>}
            {title && (
              <h2 id={hid} className="text-[38px] leading-[1.02] font-[750] tracking-[-0.045em] text-ink sm:text-[46px] lg:text-[64px]" style={{ textWrap: "balance" }}>
                {typeof title === "string" ? <Words text={title} /> : title}
              </h2>
            )}
            {intro && <p className="max-w-[640px] text-[18px] leading-relaxed text-ink2 lg:text-[20px]" style={{ textWrap: "pretty" }}>{intro}</p>}
          </div>
        )}
        {children}
      </Wrap>
    </section>
  );
}

/**
 * The opening of an inner page: a giant faded word behind, a label, a big headline that rises in word
 * by word, an intro and actions. `aside` sits on the right on desktop (a phone, a card).
 */
export function PageHero({
  label,
  title,
  intro,
  children,
  aside,
  ghost,
}: {
  label?: string;
  title: ReactNode;
  intro?: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
  /** One short word set huge and faded behind the heading, e.g. "Pricing". */
  ghost?: string;
}) {
  return (
    <section className="s-page-hero relative isolate pt-[112px] pb-4 lg:pt-[176px] lg:pb-10">
      <div className="absolute inset-x-0 top-0 -z-[2] h-[640px] bg-gradient-to-b from-[var(--s-wash)] to-transparent" aria-hidden />
      {ghost && (
        <div className="s-page-ghost" aria-hidden>
          <span>{ghost}</span>
        </div>
      )}
      <Wrap className={`grid gap-12 ${aside ? "lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16" : ""}`}>
        <div className="flex max-w-[860px] flex-col gap-6 lg:gap-7">
          {label && (
            <span className="s-in self-start" style={{ "--d": "0ms" } as CSSProperties}>
              <Label>{label}</Label>
            </span>
          )}
          <h1
            className={`leading-[0.98] font-[750] tracking-[-0.05em] text-ink ${aside ? "text-[44px] sm:text-[60px] lg:text-[72px]" : "text-[46px] sm:text-[68px] lg:text-[96px]"}`}
            style={{ textWrap: "balance" }}
          >
            {typeof title === "string" ? <Words text={title} delay={80} /> : title}
          </h1>
          {intro && (
            <p className="s-in max-w-[620px] text-[18px] leading-relaxed text-ink2 lg:text-[21px]" style={{ textWrap: "pretty", "--d": "350ms" } as CSSProperties}>
              {intro}
            </p>
          )}
          {children && (
            <div className="s-in flex flex-wrap items-center gap-3 pt-1" style={{ "--d": "480ms" } as CSSProperties}>
              {children}
            </div>
          )}
        </div>
        {aside && (
          <div className="s-in flex justify-center lg:justify-end" style={{ "--d": "300ms" } as CSSProperties}>
            {aside}
          </div>
        )}
      </Wrap>
    </section>
  );
}

/** A phone or card held up at a slight angle with a soft shadow on the ground under it. */
export function Stage({ children, tilt = -4 }: { children: ReactNode; tilt?: number }) {
  return (
    <div className="relative flex flex-col items-center">
      <div style={{ transform: `rotate(${tilt}deg)` }}>{children}</div>
      <span className="pointer-events-none -mt-6 h-12 w-[110%] bg-[radial-gradient(closest-side,var(--s-ground),transparent)]" aria-hidden />
    </div>
  );
}

/** Numbered sky circle used for steps. */
export function Num({ n, size = 52 }: { n: number; size?: number }) {
  return (
    <span className="s-chip flex flex-none items-center justify-center rounded-full bg-sky text-[15px] font-bold text-navy" style={{ width: size, height: size }} aria-hidden>
      {n}
    </span>
  );
}

/** Numbered steps: a column on phones, a row on desktop, joined by a line that draws across. */
export function Steps({ items, cols = 3 }: { items: { title: string; body: ReactNode }[]; cols?: 2 | 3 | 4 | 5 }) {
  const grid = { 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-2 lg:grid-cols-4", 5: "md:grid-cols-3 lg:grid-cols-5" }[cols];
  return (
    <div className="relative">
      <span className="s-steps-line absolute top-[26px] right-0 left-0 hidden h-[2px] bg-line lg:block" data-reveal="" aria-hidden />
      <ol className={`relative grid gap-8 md:gap-10 ${grid}`} data-reveal="stagger">
        {items.map((s, i) => (
          <li key={s.title} className="flex gap-5 md:flex-col md:gap-4">
            <span className="flex-none rounded-full bg-bg p-0 lg:pr-3">
              <Num n={i + 1} size={52} />
            </span>
            <span className="flex flex-col gap-1.5 md:pt-1">
              <strong className="text-[20px] font-bold tracking-[-0.01em] text-ink lg:text-[22px]">{s.title}</strong>
              <span className="text-[16px] leading-relaxed text-ink3 lg:text-[17px]">{s.body}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const CHIP = { sky: "bg-sky", mint: "bg-mint", sun: "bg-sun", coral: "bg-[#ffc2b0]" } as const;

/** Feature tile with a tactile icon chip, a title and a line or two. Lifts on hover. */
export function Tile({ glyph, title, children, tone }: { glyph?: Glyph; title: ReactNode; children?: ReactNode; tone?: "sky" | "mint" | "sun" | "coral" }) {
  const chip = tone ? CHIP[tone] : "bg-surface";
  return (
    <div className="s-tile flex h-full gap-4 p-5 sm:flex-col sm:gap-2 sm:px-7 sm:py-8">
      {glyph && (
        <span className={`s-chip flex h-12 w-12 flex-none items-center justify-center rounded-[15px] sm:mb-4 sm:h-14 sm:w-14 sm:rounded-[17px] ${chip} ${tone ? "text-navy" : "text-ink"}`}>
          <Icon name={glyph} size={24} />
        </span>
      )}
      <div className="flex min-w-0 flex-col gap-1 sm:gap-2">
        <h3 className="text-[17px] font-bold tracking-[-0.01em] text-ink sm:text-[20px]">{title}</h3>
        {children && <div className="text-[15px] leading-relaxed text-ink3 sm:text-[16px]">{children}</div>}
      </div>
    </div>
  );
}

export function TileGrid({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const grid = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" }[cols];
  return (
    <div className={`grid gap-3 sm:gap-4 ${grid}`} data-reveal="stagger">
      {children}
    </div>
  );
}

/** A row with a tick, for short lists of what's included. */
export function Ticks({ items, tone = "ink" }: { items: ReactNode[]; tone?: "ink" | "navy" }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((t, i) => (
        <li key={i} className="flex items-start gap-3 text-[16px] leading-snug">
          <span className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full ${tone === "navy" ? "bg-navy text-white" : "bg-ink text-bg"}`}>
            <Icon name="check" size={14} weight={2.6} />
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

/** Closing call to action: a big sky panel with a heading, a line, buttons and the monogram in the corner. */
export function Cta({ title, body, children }: { title: ReactNode; body?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label="Get started" className="py-14 lg:py-24">
      <Wrap>
        <div data-reveal="scale" className="relative isolate overflow-hidden rounded-[32px] bg-sky px-6 py-12 text-navy md:px-12 md:py-16 lg:rounded-[44px] lg:px-20 lg:py-24">
          <div className="s-cta-mark pointer-events-none absolute -right-[18%] -bottom-[8%] -z-10 w-[80%] text-white/50 sm:-right-[8%] sm:w-[58%] lg:top-1/2 lg:right-[-3%] lg:bottom-auto lg:-mt-[15%] lg:w-[46%]" aria-hidden>
            <QaMark id="s-cta-clip" className="h-auto w-full" />
          </div>
          <div className="flex max-w-[760px] flex-col gap-5">
            <h2 className="text-[40px] leading-[1] font-[750] tracking-[-0.045em] sm:text-[52px] lg:text-[72px]" style={{ textWrap: "balance" }}>
              {title}
            </h2>
            {body && <p className="max-w-[560px] text-[18px] leading-relaxed lg:text-[20px]">{body}</p>}
            <div className="flex flex-wrap items-center gap-3 pt-3">{children}</div>
          </div>
        </div>
      </Wrap>
    </section>
  );
}

/** Native disclosure list: works with no JavaScript, opens smoothly where the browser allows. */
export function Accordion({ items, id }: { items: { q: string; a: ReactNode }[]; id?: string }) {
  return (
    <div id={id} className="s-faq flex flex-col border-t border-line" data-reveal="stagger">
      {items.map((f) => (
        <details key={f.q} className="group border-b border-line">
          <summary className="flex min-h-[68px] cursor-pointer list-none items-center justify-between gap-4 rounded-[10px] py-5 text-[18px] font-bold tracking-[-0.01em] text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink lg:text-[20px] [&::-webkit-details-marker]:hidden">
            {f.q}
            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-raised transition-colors duration-300 group-hover:bg-raised2 group-open:bg-sky group-open:text-navy">
              <span className="s-faq-icon flex">
                <Icon name="plus" size={18} weight={2.4} />
              </span>
            </span>
          </summary>
          <div className="max-w-[760px] pb-6 text-[16px] leading-relaxed text-ink2 lg:text-[17px]">{f.a}</div>
        </details>
      ))}
    </div>
  );
}

/* ───────────── Product pictures, drawn with the app's styles (not screenshots) ───────────── */

function Letter({ l, on, tone }: { l: string; on?: boolean; tone?: "ok" | "bad" }) {
  if (tone) {
    return (
      <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-white ${tone === "ok" ? "bg-ok" : "bg-bad"}`} aria-hidden>
        <Icon name={tone === "ok" ? "check" : "cross"} size={15} weight={2.6} />
      </span>
    );
  }
  return (
    <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-[12px] font-bold ${on ? "bg-navy text-white" : "border-[1.5px] border-current"}`} aria-hidden>
      {l}
    </span>
  );
}

/** E1/E2: a question on the CBT clock with one answer picked. */
export function QuestionCard({ className = "" }: { className?: string }) {
  const opts = [["A", "Hidden"], ["B", "Frank"], ["C", "Careless"], ["D", "Polite"]] as const;
  return (
    <figure className={`flex w-full flex-col gap-3 rounded-[24px] bg-surface p-6 text-ink shadow-[var(--shadow)] ${className}`} aria-label="Sample question: choose the option nearest in meaning to candid. Frank is picked.">
      <span className="flex items-center justify-between text-[13px] font-bold">
        GST 111, question 7
        <span className="flex items-center gap-1.5 text-[15px]">
          <Icon name="stopwatch" size={17} />
          <span className="tabular">06:14</span>
        </span>
      </span>
      <span className="block h-[6px] w-full overflow-hidden rounded-full bg-raised2"><span className="block h-full w-[70%] rounded-full bg-ink" /></span>
      <strong className="pt-2 pb-1 text-[17px] leading-snug font-bold">Choose the option nearest in meaning to &quot;candid&quot;.</strong>
      {opts.map(([l, t]) => (
        <span key={l} className={`flex items-center gap-3.5 rounded-[14px] px-4 py-2.5 text-[16px] ${l === "B" ? "bg-sky text-navy" : "border-[1.5px] border-line"}`}>
          <Letter l={l} on={l === "B"} />
          {t}
        </span>
      ))}
    </figure>
  );
}

/** F1: the result ring, 38 out of 50, with the chips under it. */
export function ResultCard({ className = "" }: { className?: string }) {
  const pct = 38 / 50;
  const r = 70;
  const c = 2 * Math.PI * r;
  return (
    <figure className={`flex w-full flex-col items-center gap-5 rounded-[24px] bg-surface p-6 text-ink shadow-[var(--shadow)] ${className}`} aria-label="Sample result: 38 out of 50 in MTH 101">
      <span className="self-start text-[13px] font-bold">MTH 101, 2023 exam</span>
      <span className="relative flex h-[172px] w-[172px] items-center justify-center">
        <svg viewBox="0 0 172 172" width={172} height={172} className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="86" cy="86" r={r} fill="none" stroke="var(--raised2)" strokeWidth="16" />
          <circle cx="86" cy="86" r={r} fill="none" stroke="var(--ink)" strokeWidth="16" strokeDasharray={`${c * pct} ${c}`} />
        </svg>
        <span className="flex flex-col items-center">
          <strong className="font-display text-[52px] leading-none">38</strong>
          <span className="pt-1 text-[13px] font-bold">out of 50</span>
        </span>
      </span>
      <span className="flex flex-wrap justify-center gap-2 text-[12px] font-bold">
        <span className="rounded-[8px] bg-raised px-2 py-1">27:48 taken</span>
        <span className="rounded-[8px] bg-raised px-2 py-1">+182 XP</span>
        <span className="rounded-[8px] bg-raised px-2 py-1">1.25× streak</span>
      </span>
      <span className="flex w-full flex-col gap-2.5 pt-1">
        {[["Indices", 2, 6], ["Logarithms", 3, 7], ["Sequences", 4, 7]].map(([t, a, b]) => (
          <span key={t} className="flex flex-col gap-1.5 text-[14px]">
            <span className="flex justify-between"><span>{t}</span><strong>{a} of {b}</strong></span>
            <span className="block h-[6px] overflow-hidden rounded-full bg-raised2"><span className="block h-full rounded-full bg-ink" style={{ width: `${((a as number) / (b as number)) * 100}%` }} /></span>
          </span>
        ))}
      </span>
    </figure>
  );
}

/** F12: a reviewed question and the "Why isn't it B?" explanation panel. */
export function ExplainCard({ className = "" }: { className?: string }) {
  return (
    <figure className={`flex w-full flex-col gap-3 rounded-[24px] bg-surface p-6 text-ink shadow-[var(--shadow)] ${className}`} aria-label="Sample explanation for a question you got wrong">
      <span className="flex items-center justify-between text-[13px]">
        <strong>Question 18</strong>
        <span className="text-ink3">MTH 101, Indices</span>
      </span>
      <strong className="text-[22px] font-bold">Simplify 2³ × 2⁴</strong>
      <span className="flex items-center gap-3 rounded-[14px] border-[1.5px] border-ok bg-ok-tint px-3.5 py-2.5 text-[15px]">
        <Letter l="A" tone="ok" />
        <span className="flex-1">2⁷</span>
        <span className="text-[12px] font-bold text-ok-text">Right answer</span>
      </span>
      <span className="flex items-center gap-3 rounded-[14px] border-[1.5px] border-bad bg-bad-tint px-3.5 py-2.5 text-[15px]">
        <Letter l="B" tone="bad" />
        <span className="flex-1">2¹²</span>
        <span className="text-[12px] font-bold text-bad-text">You picked this</span>
      </span>
      <span className="mt-1 flex flex-col gap-2 rounded-[18px] bg-sky p-5 text-navy">
        <strong className="font-display text-[24px] tracking-[-0.02em]">Why isn&apos;t it B?</strong>
        <span className="text-[15px] leading-snug">B multiplies the powers. When the bases are the same, you add them.</span>
        <strong className="font-display text-[24px]">3 + 4 = 7</strong>
        <span className="flex items-center gap-1.5 text-[13px]"><Icon name="check" size={15} /> Checked by a tutor</span>
      </span>
    </figure>
  );
}

/** A small course board, as in the phone welcome screen. Names are examples, labelled as such. */
export function BoardCard({ className = "" }: { className?: string }) {
  const rows = [[1, "Zainab Yusuf", 94], [2, "Tobi Adeyemi", 91], [3, "Chiamaka Obi", 89]] as const;
  return (
    <figure className={`flex w-full flex-col gap-2 rounded-[24px] bg-sky px-6 py-6 text-navy ${className}`} aria-label="Sample leaderboard">
      <span className="pb-1 text-[14px] font-bold">GST 111 this week</span>
      {rows.map(([r, n, s]) => (
        <span key={r} className="flex items-center gap-5 py-1 text-[18px] font-bold">
          <span className="w-3">{r}</span>
          <span className="flex-1">{n}</span>
          <span className="tabular">{s}</span>
        </span>
      ))}
    </figure>
  );
}
