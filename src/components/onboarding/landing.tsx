import type { CSSProperties, ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import "./landing.css";

/*
 * A2–A4: the app's /welcome page, in the style of the landing page at /. One headline, two buttons,
 * three short steps. A partner strip sits above the headline when a student arrives through a
 * centre's or an ambassador's link, and an offer line when they came from a discount link.
 */

export type LandingLinks = { home: string; website: string; start: string; signIn: string; admin: string; centres: string; help: string; privacy: string; terms: string };
export type LandingPartner = { kind: "centre" | "ambassador"; name: string; initials: string; area?: string | null; stage?: string | null };

const STEPS = [
  ["Pick your exam", "University courses, JAMB, ICAN or CIPM.", "#8cd2ff"],
  ["Sit a real past paper", "Same clock, same marking as the hall.", "#ffd25c"],
  ["Learn why", "Every answer explained, then what to fix next.", "#f0f4f7"],
] as const;

const DEFAULT_INTRO = "Practise real past questions on a CBT clock, with every answer explained.";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** "Joining through FinePoint Tutors" (A3) or "Invited by Tolu, University of Ilorin" (A4). */
function PartnerStrip({ p }: { p: LandingPartner }) {
  const centre = p.kind === "centre";
  return (
    <div className="inline-flex items-center gap-3 self-start rounded-full bg-[var(--wl-mist)] py-2 pr-5 pl-2">
      <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full text-[13px] font-bold ${centre ? "bg-[#ffd25c]" : "bg-[#a3e0be]"}`} aria-hidden>
        {p.initials}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="text-[12px] font-semibold text-[var(--wl-muted)]">{centre ? "Joining through" : "Invited by"}</span>
        <strong className="truncate text-[15px] font-bold">{centre || !p.area ? p.name : `${p.name}, ${p.area}`}</strong>
      </span>
    </div>
  );
}

/** The QA mark from the landing page: navy Q and A with the red wedge. */
function Symbol() {
  return (
    <svg className="wl-sym" viewBox="0 0 184 100" fill="#0C1E36" aria-hidden>
      <g className="q">
        <path fillRule="evenodd" d="M96.314 28.646A51 51 0 1 0 69.629 97.071ZM53.719 76.743A27 27 0 1 1 67.827 70.278L53.789 53.232L42.211 62.768Z" />
      </g>
      <g className="a">
        <path d="M76 100L115 0H145L184 100H156L130 28L104 100Z" />
        <path className="b" fill="#FF5136" d="M121.594 66H138.406L144.545 83H115.455Z" />
      </g>
    </svg>
  );
}

export function Landing({ links, partner, notice, intro }: { links: LandingLinks; partner?: LandingPartner | null; notice?: ReactNode; intro?: string }) {
  const lead =
    intro ??
    (partner?.kind === "centre" ? `Your centre uses IntelQA for ${partner.stage || "exam"} practice. Sit real past papers on a CBT clock.` : DEFAULT_INTRO);

  return (
    <div className="wl flex min-h-dvh flex-col">
      <main className="relative flex min-h-[100svh] flex-col overflow-clip">
        {/* Top bar, as on the landing page: the logo and one link */}
        <header className="relative z-10 flex items-center justify-between px-[var(--wl-pad)] py-[22px]" style={{ paddingTop: "max(22px, env(safe-area-inset-top))" }}>
          <a href={links.website} aria-label="IntelQA website" className="rounded-lg">
            <Logo size={30} variant="navy" />
          </a>
          <a href={links.signIn} className="flex min-h-11 items-center px-1 text-[16px] font-bold">Sign in</a>
        </header>

        <Symbol />

        <section className="relative z-10 flex flex-1 flex-col justify-end gap-6 px-[var(--wl-pad)] pt-16 pb-10 lg:w-[56%] lg:pb-16">
          {partner && <div className="wl-up" style={d(0)}><PartnerStrip p={partner} /></div>}
          {notice && <div className="wl-up" style={d(60)}>{notice}</div>}
          <h1 className="wl-up" style={d(80)}>Past questions, real exam conditions.</h1>
          <p className="wl-up max-w-[30ch] text-[clamp(18px,1.6vw,22px)] leading-[1.45] text-[var(--wl-muted)]" style={d(200)}>{lead}</p>
          <div className="wl-up wl-btns flex flex-wrap items-center gap-2 pt-1" style={d(320)}>
            <a href={links.start} className="wl-btn">Start practising</a>
            <a href={links.signIn} className="wl-btn ghost">I have an account</a>
          </div>
        </section>

        <ol className="wl-steps relative z-10 grid gap-2 px-[var(--wl-pad)] sm:gap-3 pb-10 sm:grid-cols-3 lg:gap-5 lg:pb-14" aria-label="How it works">
          {STEPS.map(([t, s, bg], i) => (
            <li key={t} className="wl-up" style={{ ...d(420 + i * 90), background: bg }}>
              <span className="text-[14px] font-bold opacity-60">0{i + 1}</span>
              <strong className="text-[clamp(21px,1.8vw,26px)] leading-tight font-bold tracking-[-0.02em]">{t}</strong>
              <span className="text-[16px] leading-snug">{s}</span>
            </li>
          ))}
        </ol>
      </main>

      <footer className="flex flex-wrap gap-x-6 gap-y-1 border-t border-[#d8dbdf] px-[var(--wl-pad)] py-6 text-[15px] text-[var(--wl-muted)]">
        <a href={links.centres} className="py-1 hover:text-[var(--wl-navy)]">For tutorial centres</a>
        <a href={links.admin} className="py-1 hover:text-[var(--wl-navy)]">For admins</a>
        <a href={links.help} className="py-1 hover:text-[var(--wl-navy)]">Help</a>
        <a href={links.privacy} className="py-1 hover:text-[var(--wl-navy)]">Privacy</a>
        <a href={links.terms} className="py-1 hover:text-[var(--wl-navy)]">Terms</a>
      </footer>
    </div>
  );
}
