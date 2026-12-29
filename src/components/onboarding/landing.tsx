import type { ReactNode } from "react";
import { Icon, type Glyph } from "@/components/ui/icon";
import { Logo } from "@/components/ui/logo";

/*
 * A2–A4: the app's /welcome page. This server component has no client JS of its own; a partner
 * strip may sit above the headline when a student arrives through a referral link.
 */

export type LandingLinks = { home: string; website: string; start: string; signIn: string; admin: string; centres: string; help: string; privacy: string; terms: string };
export type LandingPartner = { kind: "centre" | "ambassador"; name: string; initials: string; area?: string | null; stage?: string | null };

const STEPS_PHONE = [
  ["Pick what you are writing", "University, JAMB or professional exams"],
  ["Sit a real past paper", "Same clock, same marking"],
  ["Learn why", "Every answer is explained"],
] as const;

const STEPS_DESK = [
  ["Pick what you are writing", "Your school and courses, JAMB subjects, or your professional papers and diet."],
  ["Sit a real past paper", "The same number of questions, the same time and the same marking."],
  ["Learn why", "Every answer is explained, and we show which topic to fix next."],
] as const;

const FEATURES: { glyph: Glyph; title: string; phone: string; desk?: string }[] = [
  { glyph: "offline", title: "Works with no data", phone: "About 200 KB a paper", desk: "About 200 KB a paper" },
  { glyph: "bulb", title: "Checked by a person", phone: "Every question, before you see it", desk: "Every question" },
  { glyph: "board", title: "Ranks that mean something", phone: "Three ranked tests before you join a board", desk: "Three tests to join a board" },
  { glyph: "calendar", title: "A challenge every day", phone: "10 questions, same for everyone" },
  { glyph: "chat", title: "Ask when you are stuck", phone: "A clear answer on any question you have sat" },
  { glyph: "flame", title: "Streaks with freezes", phone: "Miss a day without losing it", desk: "Miss a day, keep it" },
];

const BOARD = [
  [1, "Zainab Yusuf", 94],
  [2, "Tobi Adeyemi", 91],
  [3, "Chiamaka Obi", 89],
] as const;

const DEFAULT_INTRO = "University exams, JAMB, ICAN and CIPM. Practise on a real CBT clock, with every answer explained.";
const DEFAULT_INTRO_DESK = "University exams, JAMB, ICAN and CIPM. Practise on a real CBT clock, with every answer explained by a person.";

const primary =
  "inline-flex h-[52px] items-center justify-center rounded-[14px] bg-accent px-6 text-[16px] font-bold text-on-accent transition-colors duration-[120ms] hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-ink";
const navyBtn =
  "inline-flex h-[52px] items-center justify-center rounded-[14px] bg-navy px-6 text-[16px] font-bold text-white transition-colors duration-[120ms] hover:bg-[#1b3a5c] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-navy";

/** "Joining through FinePoint Tutors" (A3) or "Invited by Tolu, University of Ilorin" (A4). */
function PartnerStrip({ p, onSky }: { p: LandingPartner; onSky?: boolean }) {
  const centre = p.kind === "centre";
  return (
    <div className={`flex items-center gap-4 rounded-[18px] px-4 py-3.5 lg:inline-flex lg:self-start lg:rounded-[14px] lg:py-2.5 lg:pr-5 ${onSky ? "bg-white text-navy" : "bg-raised text-ink"}`}>
      <span className={`flex h-14 w-14 flex-none items-center justify-center rounded-full text-[15px] font-bold text-navy lg:h-10 lg:w-10 lg:text-[13px] ${centre ? "bg-sun" : "bg-mint"}`} aria-hidden>
        {p.initials}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-[14px] font-semibold lg:text-[12px]">{centre ? "Joining through" : "Invited by"}</span>
        <strong className="truncate text-[19px] font-bold lg:text-[15px]">{centre || !p.area ? p.name : `${p.name}, ${p.area}`}</strong>
      </span>
    </div>
  );
}

function Letter({ l, on, small }: { l: string; on?: boolean; small?: boolean }) {
  return (
    <span
      className={`flex flex-none items-center justify-center rounded-full text-[13px] font-bold ${small ? "h-6 w-6 text-[11px]" : "h-[30px] w-[30px]"} ${
        on ? "bg-navy text-white" : "border-[1.5px] border-navy text-navy"
      }`}
      aria-hidden
    >
      {l}
    </span>
  );
}

/** The question card under the hero on phones (a picked answer in sky). Also used on www. */
export function PhoneCard() {
  const opts = [["A", "Prophase"], ["B", "Metaphase"], ["C", "Anaphase"]] as const;
  return (
    <figure className="flex flex-col gap-3 rounded-[24px] bg-raised p-5 text-ink" aria-label="A sample question">
      <span className="text-[14px] font-bold">BIO 101 · Cell division</span>
      <strong className="pb-1 text-[19px] leading-snug font-bold">In which stage of mitosis do chromosomes line up at the equator?</strong>
      {opts.map(([l, t]) => (
        <span key={l} className={`flex items-center gap-4 rounded-[14px] px-4 py-3.5 text-[17px] ${l === "B" ? "bg-sky text-navy" : "border-[1.5px] border-line bg-surface"}`}>
          {l === "B" ? <Letter l={l} on /> : <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full border-[1.5px] border-current text-[13px] font-bold" aria-hidden>{l}</span>}
          {t}
        </span>
      ))}
    </figure>
  );
}

/** The live-looking CBT card in the desktop hero: timer, progress, four options. Also used on www. */
export function DeskCard() {
  const opts = [["A", "Hidden"], ["B", "Frank"], ["C", "Careless"], ["D", "Polite"]] as const;
  return (
    <figure className="flex w-full max-w-[452px] flex-col gap-3 rounded-[28px] bg-white p-7 text-navy" aria-label="A sample question">
      <span className="flex items-center justify-between text-[13px] font-bold">
        GST 111, question 7
        <span className="flex items-center gap-1.5 text-[16px]">
          <Icon name="stopwatch" size={18} />
          <span className="tabular-nums">06:14</span>
        </span>
      </span>
      <span className="block h-[7px] w-full overflow-hidden rounded-full bg-[#dde3ea]">
        <span className="block h-full w-[70%] rounded-full bg-navy" />
      </span>
      <strong className="pt-2 pb-1 text-[18px] leading-snug font-bold">Choose the option nearest in meaning to &quot;candid&quot;.</strong>
      {opts.map(([l, t]) => (
        <span key={l} className={`flex items-center gap-4 rounded-[14px] px-4 py-3 text-[16px] ${l === "B" ? "bg-sky" : "border-[1.5px] border-[#dde3ea]"}`}>
          <Letter l={l} on={l === "B"} small />
          {t}
        </span>
      ))}
    </figure>
  );
}

export function Landing({ links, partner, notice, intro }: { links: LandingLinks; partner?: LandingPartner | null; notice?: ReactNode; intro?: string }) {
  const centreIntro = partner?.kind === "centre" ? `Your centre uses IntelQA for ${partner.stage || "exam"} practice.` : null;
  const ambIntro = partner?.kind === "ambassador" ? "University exams, JAMB, ICAN and CIPM. Practise on a real CBT clock." : null;
  const phoneIntro = intro ?? centreIntro ?? ambIntro ?? DEFAULT_INTRO;
  const deskIntro = intro ?? centreIntro ?? DEFAULT_INTRO_DESK;
  const navLink = "rounded-[10px] px-3 py-2.5 text-[16px] font-bold text-ink hover:bg-raised focus-visible:ring-2 focus-visible:ring-ink";

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {/* Top bar */}
      <header className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-[22px] lg:h-[92px] lg:px-20" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <a href={links.home} aria-label="IntelQA home" className="rounded-lg focus-visible:ring-2 focus-visible:ring-ink">
          <span className="lg:hidden"><Logo size={32} /></span>
          <span className="hidden lg:inline"><Logo size={36} /></span>
        </a>
        <nav aria-label="Site" className="hidden items-center gap-3 lg:flex">
          <a href="#how" className={navLink}>How it works</a>
          <a href="#features" className={navLink}>Features</a>
          <a href={links.centres} className={navLink}>For tutorial centres</a>
          <a href={links.admin} className={navLink}>For admins</a>
          {links.home !== links.website && <a href={links.website} className={navLink}>IntelQA website</a>}
          <a href={links.signIn} className="ml-3 inline-flex h-12 items-center rounded-[12px] border-[1.5px] border-line px-5 text-[16px] font-bold hover:bg-raised focus-visible:ring-2 focus-visible:ring-ink">Log in</a>
        </nav>
        <div className="-mr-2 flex h-11 items-center gap-1 lg:hidden">
          {links.home !== links.website && <a href={links.website} className="rounded-lg px-2 py-2 text-[14px] font-semibold">Website</a>}
          <a href={links.signIn} className="rounded-lg px-2 py-2 text-[17px] font-bold">Log in</a>
        </div>
      </header>

      <main>
        {/* Phone hero */}
        <section className="flex flex-col gap-5 px-[22px] pt-2 lg:hidden">
          {partner && <PartnerStrip p={partner} />}
          {notice}
          <h1 className="font-display text-[44px] leading-[1.02] tracking-[-0.03em]">Past questions, real exam conditions.</h1>
          <p className="text-[18px] leading-relaxed text-ink">{phoneIntro}</p>
          <a href={links.start} className={`${primary} w-full`}>Start practising</a>
          <div className="pt-3"><PhoneCard /></div>
        </section>

        {/* Desktop hero */}
        <section className="mx-auto hidden max-w-[1440px] px-10 lg:block">
          <div className="grid grid-cols-[1fr_auto] items-center gap-12 rounded-[40px] bg-sky px-[64px] py-[72px] text-navy xl:px-[64px]">
            <div className="flex flex-col gap-7">
              {partner && <PartnerStrip p={partner} onSky />}
              {notice}
              <h1 className="font-display text-[clamp(56px,6vw,92px)] leading-[0.98] tracking-[-0.035em]">
                Past questions,
                <br />
                real exam
                <br />
                conditions.
              </h1>
              <p className="max-w-[520px] text-[20px] leading-relaxed">{deskIntro}</p>
              <div className="flex items-center gap-4">
                <a href={links.start} className={navyBtn}>Start practising</a>
                <a href={links.signIn} className="inline-flex h-[52px] items-center rounded-[14px] px-4 text-[16px] font-bold hover:bg-white/40 focus-visible:ring-2 focus-visible:ring-navy">I have an account</a>
              </div>
            </div>
            <DeskCard />
          </div>
        </section>

        {/* Three steps */}
        <section id="how" className="scroll-mt-6 px-[22px] pt-12 lg:mx-auto lg:max-w-[1440px] lg:px-[104px] lg:pt-16">
          <h2 className="font-display pb-5 text-[34px] tracking-[-0.03em] lg:sr-only">Three steps to ready</h2>
          <ol className="flex flex-col lg:hidden">
            {STEPS_PHONE.map(([t, s], i) => (
              <li key={t} className="flex items-center gap-4 border-b border-line py-4 last:border-0">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-sky text-[15px] font-bold text-navy">{i + 1}</span>
                <span className="flex flex-col gap-0.5">
                  <strong className="text-[18px] font-bold">{t}</strong>
                  <span className="text-[15px] text-ink3">{s}</span>
                </span>
              </li>
            ))}
          </ol>
          <ol className="hidden grid-cols-3 gap-12 lg:grid">
            {STEPS_DESK.map(([t, s], i) => (
              <li key={t} className="flex flex-col gap-3">
                <span className="mb-2 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-sky text-[15px] font-bold text-navy">{i + 1}</span>
                <strong className="text-[20px] font-bold">{t}</strong>
                <span className="max-w-[380px] text-[17px] leading-relaxed text-ink3">{s}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-6 px-[22px] pt-12 lg:mx-auto lg:max-w-[1440px] lg:px-10 lg:pt-16 lg:pb-20">
          <h2 className="font-display pb-5 text-[34px] tracking-[-0.03em] lg:sr-only">Built for how you study</h2>
          <ul className="flex flex-col lg:hidden">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-center gap-4 border-b border-line py-3.5 last:border-0">
                <span className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-[14px] bg-raised">
                  <Icon name={f.glyph} size={22} />
                </span>
                <span className="flex flex-col gap-0.5">
                  <strong className="text-[18px] font-bold">{f.title}</strong>
                  <span className="text-[15px] leading-snug text-ink3">{f.phone}</span>
                </span>
              </li>
            ))}
          </ul>
          <ul className="hidden grid-cols-4 gap-4 lg:grid">
            {FEATURES.filter((f) => f.desk).map((f) => (
              <li key={f.title} className="flex flex-col gap-2 rounded-[24px] bg-raised px-6 py-7">
                <Icon name={f.glyph} size={26} />
                <strong className="pt-3 text-[17px] font-bold">{f.title}</strong>
                <span className="text-[14px] text-ink3">{f.desk}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Phone: a board and the closing buttons */}
        <section className="flex flex-col gap-5 px-[22px] pt-10 lg:hidden">
          <figure className="flex flex-col gap-3 rounded-[24px] bg-sky px-5 py-6 text-navy" aria-label="A sample leaderboard">
            <span className="pb-1 text-[15px] font-bold">GST 111 this week</span>
            {BOARD.map(([r, n, s]) => (
              <span key={r} className="flex items-center gap-5 py-1.5 text-[19px] font-bold">
                <span className="w-3">{r}</span>
                <span className="flex-1">{n}</span>
                <span className="tabular-nums">{s}</span>
              </span>
            ))}
          </figure>
          <a href={links.start} className={`${primary} mt-3 w-full`}>Start practising</a>
          <a href={links.signIn} className="flex h-[52px] items-center justify-center rounded-[14px] text-[17px] font-bold hover:bg-raised">I have an account</a>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1440px] flex-wrap gap-x-5 gap-y-2 px-[22px] pt-8 pb-10 text-[15px] text-ink3 lg:border-t lg:border-line lg:px-20 lg:pt-8">
        <a href={links.admin} className="py-1 hover:text-ink">For admins</a>
        <a href={links.centres} className="py-1 hover:text-ink">For tutorial centres</a>
        <a href={links.help} className="py-1 hover:text-ink">Help</a>
        <a href={links.privacy} className="py-1 hover:text-ink">Privacy</a>
        <a href={links.terms} className="py-1 hover:text-ink">Terms</a>
      </footer>
    </div>
  );
}
