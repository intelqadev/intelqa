"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type Glyph } from "./icon";
import { Logo } from "./logo";
import { siteUrl } from "@/lib/hosts";

/** Phone-width column, centred on larger screens. `wide` opens up to a reading column on desktop. */
export function Screen({ children, className = "", bg, wide }: { children: ReactNode; className?: string; bg?: string; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh w-full justify-center" style={bg ? { background: bg } : undefined}>
      <div className={`relative flex min-h-dvh w-full flex-col ${wide ? "max-w-[520px] lg:max-w-[780px] lg:px-4 lg:pb-16" : "max-w-[480px] md:max-w-[560px]"} ${className}`} style={{ paddingTop: "env(safe-area-inset-top)" }}>
        {children}
      </div>
    </div>
  );
}

/** Top bar for inner screens: back or close on the left, a short title, actions on the right. */
export function AppBar({
  title,
  sub,
  lead = "back",
  onLead,
  border,
  children,
}: {
  title?: ReactNode;
  sub?: ReactNode;
  lead?: "back" | "close" | "none";
  onLead?: () => void;
  border?: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  return (
    <header className={`flex h-14 flex-none items-center gap-1 px-2 ${border ? "border-b border-line" : ""}`}>
      {lead !== "none" && (
        <button
          type="button"
          aria-label={lead === "close" ? "Close" : "Back"}
          onClick={onLead ?? (() => (window.history.length > 1 ? router.back() : router.push("/home")))}
          className="flex h-11 w-11 flex-none items-center justify-center rounded-xl text-ink hover:bg-raised"
        >
          <Icon name={lead === "close" ? "close" : "back"} size={24} />
        </button>
      )}
      <div className={`flex min-w-0 flex-1 flex-col ${lead === "none" ? "pl-3" : ""}`}>
        {title && <span className="truncate text-[18px] font-bold text-ink">{title}</span>}
        {sub && <span className="truncate text-[13px] text-ink3">{sub}</span>}
      </div>
      <div className="flex flex-none items-center gap-1 pr-1">{children}</div>
    </header>
  );
}

export const TABS: { href: string; name: string; glyph: Glyph; match: RegExp }[] = [
  { href: "/home", name: "Home", glyph: "home", match: /^\/(home|daily|app\/dashboard)/ },
  { href: "/practise", name: "Practise", glyph: "paper", match: /^\/(practise|course|quiz|cards|app\/practice|app\/past-questions)/ },
  { href: "/ranks", name: "Ranks", glyph: "board", match: /^\/ranks/ },
  { href: "/me", name: "Me", glyph: "profile", match: /^\/(me|app\/profile)/ },
];

/** Bottom tabs on phones: white bar with a hairline on top; the current tab is navy and bold. */
export function TabBar() {
  const path = usePathname();
  return (
    <div className="sticky bottom-0 z-10 flex-none border-t border-line bg-bg lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <nav aria-label="Main" className="flex h-[64px] items-center justify-around px-2">
        {TABS.map((t) => {
          const on = t.match.test(path);
          return (
            <Link key={t.href} href={t.href} className={`flex min-w-16 flex-col items-center gap-1 ${on ? "text-ink" : "text-ink3"}`} aria-current={on ? "page" : undefined}>
              <Icon name={t.glyph} size={22} weight={on ? 2.2 : 1.8} />
              <span className={`text-[12px] ${on ? "font-bold" : "font-medium"}`}>{t.name}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/**
 * Desktop navigation for the student app: logo, the four tabs as pills (the current one in sky),
 * and XP, the bell and the avatar on the right. Phones use the bottom tab bar instead.
 */
export function TopNav({ xp, initials: ini, unread }: { xp?: number; initials?: string; unread?: boolean }) {
  const path = usePathname();
  return (
    <>
      <div className="sticky top-0 z-30 hidden border-b border-line bg-bg lg:block">
        <div className="mx-auto flex h-[76px] max-w-[1200px] items-center gap-10 px-12">
          <Link href="/home" aria-label="Home">
            <Logo size={30} />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-2">
            {TABS.map((t) => {
              const on = t.match.test(path);
              return (
                <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`rounded-[12px] px-4 py-2.5 text-[15px] font-bold ${on ? "bg-sky text-navy" : "text-ink hover:bg-raised"}`}>
                  {t.name}
                </Link>
              );
            })}
          </nav>
          <a href={siteUrl("/")} className="rounded-[12px] px-3 py-2.5 text-[14px] font-bold text-ink2 hover:bg-raised">Website</a>
          <span className="flex-1" />
          {xp != null && <span className="text-[14px] font-bold tabular">{xp.toLocaleString()} XP</span>}
          <Link href="/me/notifications" aria-label="Notifications" className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-raised">
            <Icon name="bell" size={22} />
            {unread && <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-coral" />}
          </Link>
          {ini && (
            <Link href="/me" aria-label="Me" className="flex h-11 w-11 items-center justify-center rounded-full bg-sky text-[14px] font-bold text-navy">
              {ini}
            </Link>
          )}
        </div>
      </div>
      <div className="flex h-9 items-center justify-end px-4 lg:hidden">
        <a href={siteUrl("/")} className="rounded-md px-2 py-1 text-[13px] font-semibold text-ink2 hover:bg-raised">IntelQA website</a>
      </div>
    </>
  );
}

/** Bottom sheet over a scrim. */
export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-center bg-scrim" onClick={onClose} role="presentation">
      <div className="flex w-full max-w-[480px] flex-col justify-end">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          onClick={(e) => e.stopPropagation()}
          className="sheet-in flex max-h-[92dvh] flex-col gap-4 overflow-y-auto rounded-t-[24px] bg-surface px-6 pt-2.5 pb-7"
          style={{ paddingBottom: "calc(28px + env(safe-area-inset-bottom))" }}
        >
          <span className="h-1 w-10 flex-none self-center rounded-full bg-line" />
          {children}
        </div>
      </div>
    </div>
  );
}

/** Centred dialog over a scrim. */
export function Dialog({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-scrim p-6" onClick={onClose} role="presentation">
      <div role="alertdialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()} className="flex w-full max-w-[440px] flex-col gap-4 rounded-[24px] bg-surface p-6">
        {children}
      </div>
    </div>
  );
}

/** Messages sheet: info (grey), ok "Done" (green), warn "Take care" (amber), bad "Something is wrong" (red). */
const BANNER = {
  info: ["bg-raised", "text-ink", "text-ink"],
  warn: ["bg-flag-tint", "text-flag-text", "text-ink"],
  bad: ["bg-bad-tint", "text-bad-text", "text-ink"],
  ok: ["bg-ok-tint", "text-ok-text", "text-ink"],
  accent: ["bg-sky-tint", "text-ink", "text-ink"],
} as const;

/**
 * A message box. With `title`, the title takes the tone's colour and the body sits under it in ink
 * ("5 minutes left / We submit for you when it reaches zero."). Without it, the children are the line.
 */
export function Banner({ tone = "info", icon, title, children, action }: { tone?: keyof typeof BANNER; icon?: Glyph; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  const [bg, head, body] = BANNER[tone];
  return (
    <div className={`flex items-start gap-3 rounded-[14px] px-4 py-3.5 text-[14px] leading-snug ${bg}`} role="status">
      {icon && <span className={`mt-0.5 flex-none ${title ? head : body}`}><Icon name={icon} size={20} /></span>}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <strong className={`text-[15px] font-bold ${head}`}>{title}</strong>}
        {children && <span className={body}>{children}</span>}
      </span>
      {action && <span className="flex-none self-center">{action}</span>}
    </div>
  );
}

/** Empty / error states: icon tile, title, explanation. */
export function EmptyState({ glyph, tone = "raised", title, children }: { glyph: Glyph; tone?: "raised" | "ok" | "bad" | "flag" | "accent" | "hl"; title: string; children?: ReactNode }) {
  const tile = { raised: ["bg-raised", "var(--ink)"], ok: ["bg-ok-tint", "var(--ok-text)"], bad: ["bg-bad-tint", "var(--bad-text)"], flag: ["bg-flag-tint", "var(--flag-text)"], accent: ["bg-sky", "#0C2947"], hl: ["bg-sun", "#0C2947"] }[tone];
  return (
    <div className="flex flex-col items-center gap-3.5 px-7 pt-14 text-center">
      <span className={`flex h-[72px] w-[72px] items-center justify-center rounded-[20px] ${tile[0]}`}>
        <Icon name={glyph} size={36} color={tile[1]} />
      </span>
      <strong className="font-display text-[24px]">{title}</strong>
      {children && <p className="text-[15px] leading-relaxed text-ink2" style={{ textWrap: "pretty" }}>{children}</p>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[20px] border-[1.5px] border-line bg-surface ${className}`}>{children}</div>;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`skeleton block rounded-[10px] bg-raised ${className}`} />;
}

export function Bar({ pct, color = "var(--ink)", height = 8, track = "var(--raised2)" }: { pct: number; color?: string; height?: number; track?: string }) {
  return (
    <div className="w-full overflow-hidden rounded-full" style={{ height, background: track }} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}

/** XP and streak counters. */
export function XpChip({ xp }: { xp: number }) {
  return <span className="text-[14px] font-bold tabular text-ink">{xp.toLocaleString()} XP</span>;
}

export function StreakChip({ days }: { days: number }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-raised py-1.5 pr-3 pl-2.5 text-[13px] font-bold text-ink">
      <Icon name="flame" size={15} color="var(--coral)" fill="var(--coral)" weight={1.5} />
      {days}
    </span>
  );
}

/** Filter chip: grey at rest, navy when on (choice and filter states sheet). */
export function Pill({ on, children, onClick, tone }: { on?: boolean; children: ReactNode; onClick?: () => void; tone?: "flag" }) {
  const base = "whitespace-nowrap rounded-full px-3.5 py-2 text-[14px] font-semibold transition-colors duration-[120ms]";
  const cls = on ? "bg-chip text-on-chip" : tone === "flag" ? "bg-flag-tint text-flag-text" : "bg-raised text-ink hover:bg-raised2";
  return (
    <button type="button" onClick={onClick} className={`${base} ${cls}`} aria-pressed={on}>
      {children}
    </button>
  );
}

/** Small status tag: "New", "Resume", "Premium", "Live", "To review", "Failed". */
const TAGS = {
  sky: "bg-sky text-navy",
  grey: "bg-raised text-ink",
  ok: "bg-ok-tint text-ok-text",
  bad: "bg-bad-tint text-bad-text",
  warn: "bg-flag-tint text-flag-text",
  navy: "bg-chip text-on-chip",
} as const;
export function Tag({ tone = "grey", icon, children }: { tone?: keyof typeof TAGS; icon?: Glyph; children: ReactNode }) {
  return (
    <span className={`inline-flex flex-none items-center gap-1 rounded-[8px] px-2 py-1 text-[13px] font-bold whitespace-nowrap ${TAGS[tone]}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}

/** Short-lived message at the bottom of the screen. */
export function useToast() {
  const [msg, setMsg] = useState<{ title: string; body?: string; action?: { label: string; href: string } } | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4500);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? (
    <div className="fixed inset-x-0 bottom-24 z-50 flex justify-center px-3.5" role="status">
      <div className="flex w-full max-w-[452px] items-start gap-3 rounded-[14px] bg-navy p-4 text-white shadow-card">
        <Icon name="check" size={20} color="#FFFFFF" weight={2.4} />
        <div className="flex flex-1 flex-col gap-0.5">
          <strong className="text-sm">{msg.title}</strong>
          {msg.body && <span className="text-[13px] leading-snug opacity-85">{msg.body}</span>}
        </div>
        {msg.action && (
          <Link href={msg.action.href} onClick={() => setMsg(null)} className="self-center px-1 text-sm font-bold text-sky">{msg.action.label}</Link>
        )}
      </div>
    </div>
  ) : null;
  return { show: (title: string, body?: string, action?: { label: string; href: string }) => setMsg({ title, body, action }), node };
}

export function initials(name: string | null | undefined) {
  return (name ?? "?").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

const AV = ["#9CDBFF", "#B1E4CA", "#FFD96E", "#FFC2B0", "#E6EBF0"];
export function Avatar({ name, size = 28, me }: { name: string; size?: number; me?: boolean }) {
  const i = [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AV.length;
  return (
    <span
      className="flex flex-none items-center justify-center rounded-full font-bold text-navy"
      style={{ width: size, height: size, fontSize: size * 0.36, background: me ? "#9CDBFF" : AV[i] }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function fmtClock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}
