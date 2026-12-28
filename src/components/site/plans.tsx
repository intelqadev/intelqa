import { LINKS, PREMIUM_NAIRA, naira } from "./content";
import { Icon } from "@/components/ui/icon";
import { Arrow, BTN, Ticks } from "./ui";

export const FREE_ITEMS = [
  "The daily challenge, with explanations",
  "3 quick drills a day",
  "The first quiz in each of your courses, with explanations",
  "Leaderboards, streaks and badges",
  "Friend challenges",
  "1 question to Ask",
];

export const PREMIUM_ITEMS = [
  "Every quiz and every past paper",
  "Exam simulation on the real clock",
  "Topic practice and retry your mistakes",
  "Every explanation, on every question",
  "Offline downloads",
  "Flashcards",
  "5 Ask questions a day",
];

/** Free and Premium side by side. Premium is the sky card, with a sheen that passes on hover. */
export function Plans({ compact }: { compact?: boolean }) {
  return (
    <div className="grid gap-4 md:grid-cols-2" data-reveal="stagger">
      <div className="s-lift flex flex-col gap-7 rounded-[32px] border-[1.5px] border-line bg-surface p-7 lg:p-10">
        <div className="flex flex-col gap-3">
          <h3 className="text-[20px] font-bold text-ink">Free</h3>
          <p className="text-[60px] leading-none font-[750] tracking-[-0.05em] text-ink lg:text-[76px]">₦0</p>
          <p className="text-[16px] text-ink3">For as long as you like. No card needed.</p>
        </div>
        <div className="text-ink"><Ticks items={compact ? FREE_ITEMS.slice(0, 4) : FREE_ITEMS} /></div>
        <a href={LINKS.start} className={`${BTN.secondary} mt-auto`}>Start for free</a>
      </div>
      <div className="s-premium s-lift flex flex-col gap-7 rounded-[32px] bg-sky p-7 text-navy shadow-[0_40px_80px_-40px_rgba(12,41,71,.55)] lg:p-10">
        <div className="flex flex-col gap-3">
          <h3 className="flex items-center justify-between text-[20px] font-bold">
            Premium
            <span className="s-chip flex h-10 w-10 items-center justify-center rounded-[12px] bg-white/70"><Icon name="gem" size={20} /></span>
          </h3>
          <p className="flex flex-wrap items-baseline gap-x-3 text-[60px] leading-none font-[750] tracking-[-0.05em] lg:text-[76px]">
            {naira(PREMIUM_NAIRA)}
            <span className="text-[17px] font-bold tracking-normal">per cycle</span>
          </p>
          <p className="text-[16px]">A semester, your UTME year or one exam diet. One payment. It doesn&apos;t renew by itself.</p>
        </div>
        <Ticks tone="navy" items={compact ? ["Everything in Free", ...PREMIUM_ITEMS.slice(0, 5)] : ["Everything in Free", ...PREMIUM_ITEMS]} />
        <a href={LINKS.start} className={`${BTN.navy} mt-auto`}>Get Premium <Arrow /></a>
      </div>
    </div>
  );
}
