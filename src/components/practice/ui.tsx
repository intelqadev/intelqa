"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import type { Me } from "@/lib/types";
import { TopNav } from "@/components/ui/kit";
import { Icon, Spinner, type Glyph } from "@/components/ui/icon";

/* Pieces shared by Home, Practise, the session runner, results and review (design sections 07–10). */

/** Fields the redesign adds to the profile. Older cached profiles may not have them yet. */
export type MeMore = Me & {
  path?: "university" | "jamb" | "professional" | null;
  stage?: string | null;
  examDate?: string | null;
  diet?: { id: string; name: string; startsOn: string; weeksAway: number } | null;
  countdown?: { label: string; days: number } | null;
};

/** 1 → "1st", 14 → "14th", 22 → "22nd". */
export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n.toLocaleString()}${s}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/**
 * Bottom sheet on phones, centred card on desktop (the Mobile and Desktop images show both).
 * Escape and the scrim close it unless `locked` (e.g. while something is sending).
 */
export function Modal({ open, onClose, label, children, locked }: { open: boolean; onClose: () => void; label: string; children: ReactNode; locked?: boolean }) {
  useEffect(() => {
    if (!open || locked) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, locked, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-scrim lg:items-center lg:p-6" onClick={locked ? undefined : onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-[520px] flex-col gap-5 overflow-y-auto rounded-t-[28px] bg-surface px-6 pt-3 motion-safe:animate-[sheet-in_0.26s_cubic-bezier(0.22,1,0.36,1)] lg:max-w-[440px] lg:rounded-[24px] lg:px-7 lg:pt-7 lg:pb-7 lg:motion-safe:animate-[page-in_0.2s_ease-out]"
        style={{ paddingBottom: "calc(28px + env(safe-area-inset-bottom))" }}
      >
        <span className="h-1 w-10 flex-none self-center rounded-full bg-line lg:hidden" aria-hidden />
        {children}
      </div>
    </div>
  );
}

export function ModalTitle({ children }: { children: ReactNode }) {
  return <strong className="font-display text-[30px] leading-[1.08] lg:text-[28px]" style={{ textWrap: "balance" }}>{children}</strong>;
}

export function ModalText({ children }: { children: ReactNode }) {
  return <p className="-mt-1 text-[17px] leading-relaxed text-ink2 lg:text-[16px]" style={{ textWrap: "pretty" }}>{children}</p>;
}

/** Rounded square with an icon in it: grey by default, sky for "good news", red tint for problems. */
const TILE = {
  raised: "bg-raised text-ink",
  sky: "bg-sky text-navy",
  bad: "bg-bad-tint text-bad-text",
  sun: "bg-sun text-navy",
} as const;
export function IconTile({ glyph, tone = "raised", size = 52 }: { glyph: Glyph; tone?: keyof typeof TILE; size?: number }) {
  return (
    <span className={`flex flex-none items-center justify-center rounded-[16px] ${TILE[tone]}`} style={{ width: size, height: size }} aria-hidden>
      <Icon name={glyph} size={Math.round(size * 0.44)} />
    </span>
  );
}

/**
 * Full-page state (empty, error, loading, "Time is up"): tile, big headline, a line of help, and
 * the actions pinned to the bottom on phones. Left-aligned, as in states folders 27–29.
 */
export function StatePage({
  glyph,
  tone,
  spinner,
  title,
  children,
  actions,
  head,
}: {
  glyph?: Glyph;
  tone?: keyof typeof TILE;
  spinner?: boolean;
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  /** Shown above, e.g. the course code as a page title. */
  head?: ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100dvh-140px)] flex-1 flex-col px-6 lg:min-h-0 lg:px-0">
      {head}
      <div className="flex flex-1 flex-col justify-center gap-4 py-10 lg:flex-none lg:justify-start lg:pt-10" role={spinner ? "status" : undefined} aria-live={spinner ? "polite" : undefined}>
        {spinner ? (
          <span className="text-ink"><Spinner size={52} /></span>
        ) : glyph ? (
          <IconTile glyph={glyph} tone={tone} />
        ) : null}
        <h1 className="font-display text-[34px] leading-[1.08] lg:text-[36px]" style={{ textWrap: "balance" }}>{title}</h1>
        {children && <div className="-mt-1 text-[17px] leading-relaxed text-ink2" style={{ textWrap: "pretty" }}>{children}</div>}
      </div>
      {actions && <div className="flex flex-col gap-2 pb-6 lg:flex-row lg:items-center lg:gap-4 lg:pb-0">{actions}</div>}
    </div>
  );
}

/** Small grey box with a number and a word under it: "50 questions", "14th of 2,140". */
export function StatBox({ value, label, big }: { value: ReactNode; label: ReactNode; big?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-[18px] bg-raised px-4 py-3.5">
      <strong className={`${big ? "font-display text-[40px] leading-none" : "text-[20px]"} font-bold tabular`}>{value}</strong>
      <span className="text-[15px] leading-snug text-ink3">{label}</span>
    </div>
  );
}

/** Section heading with an optional link on the right ("Your courses · Add or remove"). */
export function SectionHead({ title, link, onLink, as: As = "h2" }: { title: ReactNode; link?: { label: string; href: string }; onLink?: { label: string; onClick: () => void }; as?: "h2" | "h3" }) {
  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      <As className="text-[21px] font-bold tracking-[-0.01em] lg:text-[19px]">{title}</As>
      {link && <Link href={link.href} className="-mr-2 rounded-lg px-2 py-2 text-[15px] font-bold hover:bg-raised">{link.label}</Link>}
      {onLink && <button type="button" onClick={onLink.onClick} className="-mr-2 rounded-lg px-2 py-2 text-[15px] font-bold hover:bg-raised">{onLink.label}</button>}
    </div>
  );
}

/**
 * One line in a list: a tile on the left, a bold title and a grey sub line, something on the
 * right. Put several in a `divide-y divide-line` parent for the hairlines between them.
 */
export function ListRow({
  tile,
  title,
  sub,
  right,
  href,
  onClick,
  chevron,
  muted,
  disabled,
  label,
}: {
  tile?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  muted?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  const body = (
    <>
      {tile}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`text-[18px] leading-snug font-bold lg:text-[17px] ${muted ? "text-ink4" : "text-ink"}`}>{title}</span>
        {sub && <span className={`text-[15px] leading-snug ${muted ? "text-ink4" : "text-ink3"}`}>{sub}</span>}
      </span>
      {right && <span className="flex flex-none items-center text-[18px] font-bold">{right}</span>}
      {chevron && <Icon name="chevR" size={22} color="var(--ink2)" />}
    </>
  );
  const cls = `flex w-full items-center gap-4 py-3.5 text-left ${disabled ? "pointer-events-none" : ""}`;
  const hover = "-mx-2 w-[calc(100%+16px)] rounded-[14px] px-2 transition-colors duration-[120ms] hover:bg-raised/60 active:bg-raised";
  if (href && !disabled) return <Link href={href} aria-label={label} className={`${cls} ${hover}`}>{body}</Link>;
  if (onClick) return <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={`${cls} ${hover} disabled:opacity-60`}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

/**
 * Score ring: navy for right, coral for wrong, grey for blank, with the score in the middle.
 * The numbers are always said in words too (aria-label, and the rows under it).
 */
export function Ring({ right, wrong, total, value, sub, size = 300, stroke = 26 }: { right: number; wrong: number; total: number; value: ReactNode; sub: ReactNode; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gap = total > 0 ? 3 : 0;
  const rightLen = total ? (Math.max(0, right) / total) * c : 0;
  const wrongLen = total ? (Math.max(0, wrong) / total) * c : 0;
  const seg = (len: number) => Math.max(0, len - gap);
  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: size }} role="img" aria-label={`${right} right, ${wrong} wrong, ${Math.max(0, total - right - wrong)} left blank`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--raised2)" strokeWidth={stroke} />
        {rightLen > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ink)" strokeWidth={stroke} strokeDasharray={`${seg(rightLen)} ${c}`} />}
        {wrongLen > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--coral)" strokeWidth={stroke} strokeDasharray={`${seg(wrongLen)} ${c}`} strokeDashoffset={-rightLen} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <strong className="font-display leading-none tabular" style={{ fontSize: size * 0.27 }}>{value}</strong>
        <span className="mt-2 text-[17px] font-bold">{sub}</span>
      </div>
    </div>
  );
}

/**
 * Level dial: ten segments, the filled share in sky and the newest one in coral, with the level
 * number in the middle. Drawn on navy (level card and the level-up screen).
 */
export function LevelRing({ level, progress, size = 64, numberSize }: { level: number; progress: number; size?: number; numberSize?: number }) {
  const n = 10;
  const filled = Math.max(0, Math.min(n, Math.round(progress * n)));
  const stroke = size * 0.12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const segLen = c / n - size * 0.05;
  return (
    <span className="relative flex flex-none items-center justify-center" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        {Array.from({ length: n }, (_, i) => (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={i < filled ? (i === filled - 1 && filled < n ? "#FF6945" : "#9CDBFF") : "rgba(156,219,255,0.25)"}
            strokeWidth={stroke}
            strokeDasharray={`${segLen} ${c}`}
            strokeDashoffset={-(c / n) * i}
          />
        ))}
      </svg>
      <strong className="relative font-display leading-none text-white" style={{ fontSize: numberSize ?? size * 0.42 }}>{level}</strong>
    </span>
  );
}

/** Mon–Sun dots for the streak card: navy for days practised, coral for today, rings for the rest. */
export function WeekDots({ current, practisedToday, dim }: { current: number; practisedToday: boolean; dim?: boolean }) {
  const today = (new Date().getDay() + 6) % 7; // Monday = 0
  const names = ["M", "T", "W", "T", "F", "S", "S"];
  // The streak runs back from today (or yesterday, if today isn't done yet).
  const lastDone = practisedToday ? today : today - 1;
  const firstDone = lastDone - current + 1;
  return (
    <ol className="flex justify-between gap-1" aria-label={`${current}-day streak${practisedToday ? ", practised today" : ", not practised today yet"}`}>
      {names.map((d, i) => {
        const done = current > 0 && i >= firstDone && i <= lastDone;
        const isToday = i === today;
        return (
          <li key={i} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <span
              className={`block aspect-square w-full max-w-[44px] rounded-full lg:max-w-[52px] ${done ? (isToday ? "bg-coral" : "bg-navy") : "border-[2px] border-navy/45"} ${dim ? "opacity-70" : ""}`}
              aria-hidden
            />
            <span className="text-[14px] font-bold text-navy" aria-hidden>{d}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Navy button that stays navy in dark mode, for use on the fixed sky panels. */
export function NavyButton({ children, onClick, href, disabled, busy }: { children: ReactNode; onClick?: () => void; href?: string; disabled?: boolean; busy?: boolean }) {
  const cls = "inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-navy px-6 text-[16px] font-bold text-white transition-colors duration-[120ms] hover:bg-[#1b3a5c] disabled:opacity-60";
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return (
    <button type="button" onClick={onClick} disabled={disabled || busy} aria-busy={busy || undefined} className={cls}>
      {busy && <Spinner size={18} />}
      {children}
    </button>
  );
}

/** Text-only action under a primary button ("Review all 50 answers", "Not now"). */
export function QuietButton({ children, onClick, href, icon, disabled, className = "" }: { children: ReactNode; onClick?: () => void; href?: string; icon?: Glyph; disabled?: boolean; className?: string }) {
  const cls = `inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] px-4 text-[16px] font-bold transition-colors duration-[120ms] hover:bg-raised disabled:text-ink4 ${className}`;
  const inner = (
    <>
      {icon && <Icon name={icon} size={20} />}
      {children}
    </>
  );
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return <button type="button" onClick={onClick} disabled={disabled} className={cls}>{inner}</button>;
}

/** Unread notifications for the bell: the list endpoint when it's loaded, else the profile's count. */
export function useUnread() {
  const { me } = useAuth();
  const { data } = useApi<{ notifications: { readAt: string | null }[] }>(me ? "/me/notifications" : null);
  return data ? data.notifications.some((n) => !n.readAt) : (me?.unread ?? 0) > 0;
}

/** The desktop top bar, filled from the signed-in profile. */
export function ProfileNav() {
  const { me } = useAuth();
  const unread = useUnread();
  return <TopNav xp={me?.xp.total} initials={me?.initials} unread={unread} />;
}

/**
 * Desktop frame for screens outside the tab group (results, review): the top bar, then a centred
 * column. On phones it's just the column.
 */
export function AppFrame({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <ProfileNav />
      <div className={`mx-auto flex w-full max-w-[560px] flex-1 flex-col px-6 lg:px-12 lg:pt-10 lg:pb-16 ${narrow ? "lg:max-w-[1000px]" : "lg:max-w-[1104px]"}`} style={{ paddingTop: "env(safe-area-inset-top)" }}>
        {children}
      </div>
    </div>
  );
}

/** Back arrow and a short bold title, as on inner pages ("‹ MTH 101"). */
export function BackBar({ title, onBack, href, right, lead = "back" }: { title?: ReactNode; onBack?: () => void; href?: string; right?: ReactNode; lead?: "back" | "close" }) {
  const router = useRouter();
  const go = onBack ?? (() => (href ? router.push(href) : window.history.length > 1 ? router.back() : router.push("/home")));
  return (
    <header className="flex h-16 flex-none items-center gap-2 lg:h-auto lg:pb-6">
      <button type="button" aria-label={lead === "close" ? "Close" : "Back"} onClick={go} className="-ml-3 flex h-11 w-11 flex-none items-center justify-center rounded-xl hover:bg-raised">
        <Icon name={lead === "close" ? "close" : "back"} size={26} />
      </button>
      {title && <span className="min-w-0 flex-1 truncate text-[18px] font-bold">{title}</span>}
      {!title && <span className="flex-1" />}
      {right}
    </header>
  );
}

/** University courses go by code ("MTH 101"); JAMB subjects and professional papers by name. */
export function courseName(c: { code: string; title: string }, path: MeMore["path"]) {
  return path === "jamb" || path === "professional" ? c.title : c.code;
}

/** What the path calls its courses. */
export function coursesWord(path: MeMore["path"]) {
  return path === "jamb" ? "subjects" : path === "professional" ? "papers" : "courses";
}

/** The streak flame with a coral spark, as on the freeze and badge sheets. */
export function FlameDot({ size }: { size: number }) {
  return (
    <span className="relative inline-flex" style={{ width: size, height: size }}>
      <Icon name="flame" size={size} weight={2.4} />
      <span className="absolute rounded-full bg-coral" style={{ width: size * 0.24, height: size * 0.24, left: "38%", top: "58%" }} />
    </span>
  );
}
