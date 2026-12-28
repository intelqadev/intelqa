"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { TopNav } from "@/components/ui/kit";
import { Icon, type Glyph } from "@/components/ui/icon";

/**
 * Shared pieces for the Ask, Flashcards, Ranks, Friends, Me and Premium screens. Kept here rather
 * than in the shared kit so other screen owners are not affected.
 */

/** Desktop column widths from the designs: a reading column, a list column, or two columns. */
const WIDTHS = { narrow: "lg:w-[550px]", list: "lg:w-[688px]", wide: "lg:w-[1104px]" } as const;

/**
 * Lets a screen take its desktop width even inside a narrower parent column, centred on the page.
 * Phones get the normal full-width column with side padding.
 */
export function Page({ width = "narrow", children, className = "" }: { width?: keyof typeof WIDTHS; children: ReactNode; className?: string }) {
  return (
    <div className={`flex w-full flex-1 flex-col px-6 pb-8 lg:max-w-[calc(100vw-96px)] lg:self-center lg:px-0 lg:pt-8 lg:pb-16 ${WIDTHS[width]} ${className}`}>
      {children}
    </div>
  );
}

/** Two columns on desktop (main, then a 352px side column); one column on phones. */
export function Columns({ main, side, className = "" }: { main: ReactNode; side: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-[42px] ${className}`}>
      <div className="flex min-w-0 flex-col">{main}</div>
      <div className="flex min-w-0 flex-col">{side}</div>
    </div>
  );
}

/** Back (or close) icon button at the top-left of an inner screen. */
export function BackButton({ close, href, onClick, label }: { close?: boolean; href?: string; onClick?: () => void; label?: string }) {
  const router = useRouter();
  const cls = "-ml-2.5 flex h-11 w-11 flex-none items-center justify-center rounded-xl text-ink hover:bg-raised";
  const name = label ?? (close ? "Close" : "Back");
  if (href) return <Link href={href} aria-label={name} className={cls}><Icon name={close ? "close" : "back"} size={24} /></Link>;
  return (
    <button type="button" aria-label={name} className={cls} onClick={onClick ?? (() => (window.history.length > 1 ? router.back() : router.push("/me")))}>
      <Icon name={close ? "close" : "back"} size={24} />
    </button>
  );
}

/** Back arrow, then a big heading and an optional grey line under it. */
export function PageHead({ title, sub, back = true, close, backHref, right }: { title: ReactNode; sub?: ReactNode; back?: boolean; close?: boolean; backHref?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-col pt-3 lg:pt-0">
      {back && <div className="pb-4"><BackButton close={close} href={backHref} /></div>}
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-display text-[34px] text-ink lg:text-[30px]">{title}</h1>
        {right}
      </div>
      {sub && <p className="pt-2 text-[17px] leading-snug text-ink3 lg:text-[15px]">{sub}</p>}
    </div>
  );
}

const TILE = { sky: "bg-sky text-navy", raised: "bg-raised text-ink", bad: "bg-bad-tint text-ink", white: "bg-white text-navy", coral: "bg-coral text-navy" } as const;

/** Square icon tile used on empty states, menu rows and sheets. */
export function Tile({ glyph, tone = "raised", size = 68, icon = 26 }: { glyph: Glyph; tone?: keyof typeof TILE; size?: number; icon?: number }) {
  return (
    <span className={`flex flex-none items-center justify-center rounded-[18px] ${TILE[tone]}`} style={{ width: size, height: size }} aria-hidden>
      <Icon name={glyph} size={icon} />
    </span>
  );
}

/**
 * Empty, ended and error states as drawn: left-aligned tile, heading and a line of text, sitting in
 * the middle of the screen on phones with the action pinned to the bottom; inline on desktop.
 */
export function Empty({ glyph, tone = "sky", title, children, action, second }: { glyph: Glyph; tone?: keyof typeof TILE; title: ReactNode; children?: ReactNode; action?: ReactNode; second?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col justify-center gap-0 py-10 lg:flex-none lg:justify-start lg:py-5">
        <span className="lg:hidden"><Tile glyph={glyph} tone={tone} /></span>
        <span className="hidden lg:block"><Tile glyph={glyph} tone={tone} size={40} icon={20} /></span>
        <h2 className="pt-4 font-display text-[28px] text-ink lg:pt-3 lg:text-[22px]">{title}</h2>
        {children && <p className="pt-2.5 text-[17px] leading-relaxed text-ink lg:text-[15px]" style={{ textWrap: "pretty" }}>{children}</p>}
      </div>
      {(action || second) && (
        <div className="flex flex-col gap-2 pt-2 lg:flex-row lg:items-center lg:gap-4">
          {action}
          {second}
        </div>
      )}
    </div>
  );
}

/** A tappable list row: icon tile (or any lead), title, grey sub line, something on the right, chevron. */
export function Row({
  lead,
  glyph,
  title,
  sub,
  right,
  href,
  onClick,
  chevron = true,
  muted,
  last,
}: {
  lead?: ReactNode;
  glyph?: Glyph;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  muted?: boolean;
  last?: boolean;
}) {
  const body = (
    <>
      {lead ?? (glyph && <Tile glyph={glyph} size={48} icon={22} />)}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`text-[17px] font-bold lg:text-[15px] ${muted ? "text-ink4" : "text-ink"}`}>{title}</span>
        {sub && <span className={`text-[15px] lg:text-[13px] ${muted ? "text-ink4" : "text-ink3"}`}>{sub}</span>}
      </span>
      {right}
      {chevron && (href || onClick) && <Icon name="chevR" size={20} color="var(--ink2)" />}
    </>
  );
  const cls = `flex w-full items-center gap-4 py-3.5 text-left ${last ? "" : "border-b border-line"} ${href || onClick ? "transition-colors duration-[120ms] hover:bg-raised/60" : ""}`;
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

/** Grey number tile: "12 days / 2 freezes". */
export function Stat({ value, label, href }: { value: ReactNode; label: ReactNode; href?: string }) {
  const body = (
    <>
      <strong className="text-[19px] font-bold text-ink lg:text-[15px]">{value}</strong>
      <span className="text-[14px] text-ink3 lg:text-[12px]">{label}</span>
    </>
  );
  const cls = "flex min-w-0 flex-1 flex-col gap-0.5 rounded-[18px] bg-raised px-4 py-3.5";
  return href ? <Link href={href} className={`${cls} hover:bg-raised2`}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Section heading inside a screen ("Badges", "What you get", "Today"). */
export function Section({ title, right, small, className = "" }: { title: ReactNode; right?: ReactNode; small?: boolean; className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <h2 className={small ? "text-[15px] font-bold text-ink lg:text-[13px]" : "text-[21px] font-bold text-ink lg:text-[17px]"}>{title}</h2>
      {right}
    </div>
  );
}

/**
 * Bottom sheet on phones, centred dialog on desktop, as the J1, G3, I13 and J12 images show.
 * Escape and the scrim close it; focus moves into it when it opens.
 */
export function Modal({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const first = box.current?.querySelector<HTMLElement>("input, button:not([data-skip])");
    first?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim lg:items-center lg:p-6" onClick={onClose} role="presentation">
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className="sheet-in flex max-h-[92dvh] w-full max-w-[480px] flex-col gap-4 overflow-y-auto rounded-t-[28px] bg-surface px-6 pt-2.5 lg:max-w-[400px] lg:rounded-[24px] lg:p-6 lg:[animation:none]"
        style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }}
      >
        <span className="h-1 w-10 flex-none self-center rounded-full bg-line lg:hidden" aria-hidden />
        {children}
      </div>
    </div>
  );
}

/** "Something went wrong" line with a retry, for screens that keep their layout around it. */
export function LoadError({ title = "This did not load", message, onRetry }: { title?: string; message?: string; onRetry: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-[14px] bg-bad-tint px-4 py-3.5" role="alert">
      <span className="mt-0.5 text-bad-text"><Icon name="report" size={20} /></span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="text-[15px] font-bold text-bad-text">{title}</strong>
        {message && <span className="text-[14px] text-ink">{message}</span>}
      </span>
      <button type="button" onClick={onRetry} className="min-h-11 flex-none self-center px-2 text-[14px] font-bold text-ink">Try again</button>
    </div>
  );
}

/** The student app's desktop top bar, for screens outside the tab layout (Ask, cards, Premium results). */
export function AppTop() {
  const { me } = useAuth();
  return <TopNav xp={me?.xp.total} initials={me?.initials} unread={!!me?.unread} />;
}

/**
 * Level badge: a dark disc with ten segments round it. Levels passed are sky, the current one
 * coral, the rest dim. `dim` greys the whole badge for levels not reached yet.
 */
export function LevelRing({ n, size = 64, dim, progress }: { n: number; size?: number; dim?: boolean; progress?: number }) {
  const segs = 10;
  // On the Me card the ring shows progress through the current level instead.
  const filled = progress != null ? Math.round(progress * segs) : n - 1;
  const r = 40;
  const c = 2 * Math.PI * r;
  const gap = 4;
  const len = c / segs - gap;
  return (
    <span className="relative flex flex-none items-center justify-center" style={{ width: size, height: size, opacity: dim ? 0.45 : 1 }} aria-hidden>
      <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0">
        <circle cx="50" cy="50" r="48" fill={dim ? "#627181" : "#0C2947"} />
        {Array.from({ length: segs }, (_, i) => {
          const on = i < filled;
          const cur = progress != null ? i === filled : i === n - 1;
          return (
            <circle
              key={i}
              cx="50"
              cy="50"
              r={r}
              fill="none"
              strokeWidth="9"
              stroke={cur ? "#FF6945" : on ? "#9CDBFF" : dim ? "#C9EBFF" : "#2E4E6C"}
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-(i * (c / segs)) + c / 4}
            />
          );
        })}
      </svg>
      <span className="relative font-display text-white" style={{ fontSize: size * 0.4 }}>{n}</span>
    </span>
  );
}

/** Fixed-colour classes that need a different value in dark mode, without touching the shared theme. */
export function AccountStyles() {
  return (
    <style>{`
.iq-podium1{background:#0C2947;color:#fff}
:root[data-theme="dark"] .iq-podium1{background:var(--raised2)}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .iq-podium1{background:var(--raised2)}}
@media (prefers-reduced-motion: reduce){.sheet-in{animation:none}}
`}</style>
  );
}
