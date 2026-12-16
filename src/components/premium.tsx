"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PREMIUM_EVENT } from "@/lib/premium-event";
import { Sheet } from "./ui/kit";
import { ButtonLink } from "./ui/button";
import { Icon, type Glyph } from "./ui/icon";

/** What Premium adds, in the order students ask for it. Enforced in src/server/services/premium.ts. */
export const PERKS: [Glyph, string][] = [
  ["file", "Every quiz and full exam simulation"],
  ["book", "The explanation behind every answer"],
  ["layers", "Flashcards that bring back what you're about to forget"],
  ["bolt", "Unlimited drills, topic practice and retry mistakes"],
  ["download", "Papers saved for offline"],
  ["sparkle", "Ask about any question, every day"],
];

export function Perks() {
  return (
    <ul className="flex flex-col gap-4 text-[15px] leading-snug">
      {PERKS.map(([glyph, text]) => (
        <li key={text} className="flex gap-3"><Icon name={glyph} size={20} color="var(--accent-text)" />{text}</li>
      ))}
    </ul>
  );
}

/** Opens whenever the server answers "this needs Premium". Mounted once, in Providers. */
export function PremiumSheet() {
  const path = usePathname();
  const [ask, setAsk] = useState<{ reason: string; path: string } | null>(null);
  useEffect(() => {
    const on = (e: Event) => setAsk({ reason: (e as CustomEvent<string>).detail, path: window.location.pathname });
    window.addEventListener(PREMIUM_EVENT, on);
    return () => window.removeEventListener(PREMIUM_EVENT, on);
  }, []);
  // Remembers the page it opened on, so following the button closes it.
  if (!ask || ask.path !== path) return null;
  return (
    <Sheet open onClose={() => setAsk(null)} label="Premium">
      <span className="flex h-[60px] w-[60px] items-center justify-center rounded-[18px] bg-highlighter"><Icon name="star" size={30} color="#15132B" /></span>
      <strong className="font-display text-2xl leading-tight">{ask.reason}</strong>
      <Perks />
      <ButtonLink href="/me/premium" full>See Premium</ButtonLink>
    </Sheet>
  );
}

/** Small mark on anything a free student can see but not open. */
export function PremiumTag() {
  return (
    <span className="flex flex-none items-center gap-1 rounded-md bg-highlighter px-1.5 py-0.5 font-mono text-[11px] font-bold text-exam-ink">
      <Icon name="lock" size={11} color="#15132B" weight={2.4} />PREMIUM
    </span>
  );
}
