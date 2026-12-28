"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { PREMIUM_EVENT } from "@/lib/premium-event";
import type { PremiumAsk } from "@/lib/premium";
import { readPremium, type MeX, type Path } from "./account/types";
import { Modal, Tile } from "./account/ui";
import { Button, ButtonLink } from "./ui/button";
import { Icon, type Glyph } from "./ui/icon";

/** What Premium adds, in the order students ask for it. Enforced in src/server/services/premium.ts. */
export const PERKS: [Glyph, string][] = [
  ["file", "Every quiz and full exam"],
  ["book", "Every explanation"],
  ["cards", "Flashcards"],
  ["bolt", "Unlimited drills and topic practice"],
  ["download", "Papers saved for offline"],
  ["chat", "5 Ask questions a day"],
];

/** The "What you get" list: a tick, the perk, a hairline between rows. */
export function Perks() {
  return (
    <ul className="flex flex-col">
      {PERKS.map(([, text], i) => (
        <li key={text} className={`flex items-center gap-4 py-3.5 text-[17px] font-bold text-ink lg:py-3 lg:text-[15px] ${i < PERKS.length - 1 ? "border-b border-line" : ""}`}>
          <Icon name="check" size={20} />
          {text}
        </li>
      ))}
    </ul>
  );
}

/** First sentence as the heading, the rest under it. */
function split(reason: string): PremiumAsk {
  const m = reason.match(/^([^]+?[.!?])\s+([^]+)$/);
  return m ? { title: m[1].replace(/\.$/, ""), body: m[2] } : { title: reason.replace(/\.$/, "") };
}

/**
 * J1: opens whenever the server answers "this needs Premium", or a screen calls askForPremium.
 * Mounted once, in Providers. A bottom sheet on phones, a dialog on desktop.
 */
export function PremiumSheet() {
  const path = usePathname();
  const router = useRouter();
  const [ask, setAsk] = useState<(PremiumAsk & { path: string }) | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<string | PremiumAsk>).detail;
      const a = typeof d === "string" ? split(d) : d;
      setAsk({ ...a, path: window.location.pathname });
    };
    window.addEventListener(PREMIUM_EVENT, on);
    return () => window.removeEventListener(PREMIUM_EVENT, on);
  }, []);
  // Remembers the page it opened on, so following the button closes it.
  const open = !!ask && ask.path === path;
  return (
    <Modal open={open} onClose={() => setAsk(null)} label="Premium">
      <Tile glyph="gem" tone="sky" size={68} icon={26} />
      <strong className="font-display text-[34px] leading-[1.08] text-ink lg:text-[28px]">{ask?.title}</strong>
      <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">{ask?.body ?? "Premium opens it, along with every explanation and unlimited practice."}</p>
      <Button full onClick={() => router.push("/me/premium")}>See Premium</Button>
      <Button full kind="quiet" onClick={() => setAsk(null)}>Not now</Button>
    </Modal>
  );
}

/** Small mark on anything a free student can see but not open. */
export function PremiumTag() {
  return (
    <span className="inline-flex flex-none items-center gap-1.5 rounded-[8px] bg-sky px-2.5 py-1 text-[13px] font-bold text-navy">
      <Icon name="gem" size={14} weight={2.2} />Premium
    </span>
  );
}

/** What one Premium cycle is called on each path. */
export function cycleWord(path: Path | null | undefined) {
  return path === "professional" ? "diet" : path === "jamb" ? "UTME year" : "semester";
}

/**
 * J11: "Premium ends in 14 days" for Home. Loads /premium itself and shows nothing unless a renewal
 * is due, so Home can simply drop it in.
 */
export function RenewalBanner() {
  const { me } = useAuth();
  const { data } = useApi<Parameters<typeof readPremium>[0]>("/premium");
  if (!data) return null;
  const p = readPremium(data);
  if (!p.renew.due || !p.active) return null;
  const days = Math.max(0, Math.ceil((new Date(p.active.until).getTime() - Date.now()) / 864e5));
  return (
    <section className="flex flex-col gap-3 rounded-[28px] bg-sky p-7 text-navy lg:gap-2.5 lg:p-5" aria-label="Premium renewal">
      <strong className="font-display text-[34px] leading-[1.08] lg:text-[28px]">Premium ends in {days} day{days === 1 ? "" : "s"}</strong>
      <span className="text-[17px] leading-snug lg:text-[15px]">Pick your next {cycleWord((me as MeX | null)?.path)} to keep every mock and explanation.</span>
      <div className="pt-2 lg:pt-1">
        <ButtonLink href="/me/premium/next" full className="!bg-navy !text-white lg:w-[168px] lg:flex-none">Renew</ButtonLink>
      </div>
    </section>
  );
}
