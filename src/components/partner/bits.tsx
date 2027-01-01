"use client";
import Link from "next/link";
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { Icon, type Glyph } from "@/components/ui/icon";
import { Logo, Mark } from "@/components/ui/logo";
import { Banner, Skeleton, Tag } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api";
import { labelCells, labelsOf } from "@/components/ui/table-labels";
import { QrCode } from "./qr";
import { daysAgo, displayLink } from "./util";
import type { CentreStudent, Note } from "./types";

/* Small pieces shared by the partner screens (setup links, centre dashboard, ambassador page). */

/** Icon tile + title + one line, as on the invitation and agreement screens. */
export function FeatureList({ items }: { items: { glyph: Glyph; title: ReactNode; sub: ReactNode }[] }) {
  return (
    <ul className="flex flex-col">
      {items.map((it, i) => (
        <li key={i} className={`flex items-center gap-4 py-2.5 lg:gap-3 lg:py-2 ${i ? "border-t border-line" : ""}`}>
          <span className="flex h-16 w-16 flex-none items-center justify-center rounded-[16px] bg-raised text-ink lg:h-10 lg:w-10 lg:rounded-[10px]">
            <Icon name={it.glyph} size={22} />
          </span>
          <span className="flex min-w-0 flex-col gap-1 lg:gap-0.5">
            <strong className="text-[19px] leading-snug font-bold lg:text-[15px]">{it.title}</strong>
            <span className="text-[16px] leading-snug text-ink3 lg:text-[13px]">{it.sub}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Setup pages: one phone column; on desktop the form sits on the left half and a sky panel fills
 * the right ("₦500 for every payment…", or the big QA mark).
 */
export function SplitShell({ children, panel = "money", panelLine, logo = true }: { children: ReactNode; panel?: "money" | "mark"; panelLine?: ReactNode; logo?: boolean }) {
  return (
    <div className="flex min-h-dvh bg-bg">
      <div className="flex min-h-dvh w-full flex-col lg:w-1/2">
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-[22px] pb-6 lg:max-w-[366px] lg:px-0 lg:pb-12" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className={`${logo ? "flex" : "hidden lg:flex"} pt-5 lg:pt-7`}>
            <Logo size={34} />
          </div>
          {children}
        </div>
      </div>
      <aside className="hidden w-1/2 flex-col bg-sky text-navy lg:flex" aria-hidden>
        {panel === "money" ? (
          <>
            <div className="flex flex-1 flex-col justify-center px-[21%]">
              <span className="font-display text-[118px] leading-none font-extrabold tracking-[-0.04em]">₦500</span>
              <span className="mt-6 max-w-[300px] text-[17px] font-bold">{panelLine ?? "for every payment your students make, renewals too."}</span>
            </div>
            <div className="flex justify-center pb-10">
              <Mark size={50} variant="navy" />
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-1 items-center justify-center">
              <Mark size={220} variant="navy" />
            </div>
            <p className="pb-12 text-center text-[17px] font-bold">Past questions, real exam conditions.</p>
          </>
        )}
      </aside>
    </div>
  );
}

/** The link in a pill with a Copy button. `onSky` makes it white, for the sky screens. */
export function CopyLink({ link, onCopy, onSky, big }: { link: string; onCopy: () => void; onSky?: boolean; big?: boolean }) {
  return (
    <div className={`flex items-center gap-3 rounded-[16px] pl-5 ${onSky ? "bg-white text-navy" : "bg-raised text-ink"} ${big ? "h-[72px]" : "h-14"}`}>
      <span className={`min-w-0 flex-1 truncate font-bold ${big ? "text-[18px]" : "text-[15px]"}`}>{displayLink(link)}</span>
      <button type="button" onClick={onCopy} className="flex h-11 min-w-11 items-center justify-center rounded-[12px] px-4 text-[14px] font-bold hover:bg-black/5" aria-label={`Copy ${displayLink(link)}`}>
        Copy
      </button>
    </div>
  );
}

/** Grey number tile, desktop dashboards: label on top, big number. */
export function Stat({ label, value, note, bad }: { label: ReactNode; value: ReactNode; note?: ReactNode; bad?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-[18px] bg-raised px-4 py-4">
      <span className="text-[13px] text-ink2">{label}</span>
      <strong className="truncate font-display text-[28px] leading-tight font-extrabold tabular">{value}</strong>
      {note && <span className={`text-[12px] font-bold ${bad ? "text-bad-text" : "text-ink3"}`}>{note}</span>}
    </div>
  );
}

/** Phone tile: number first, then a short word ("48 / signed up"). */
export function MiniStat({ value, label }: { value: ReactNode; label: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[16px] bg-raised px-4 py-3.5">
      <strong className="truncate text-[20px] font-bold tabular">{value}</strong>
      <span className="text-[15px] text-ink3">{label}</span>
    </div>
  );
}

/** Title, a grey line, a back crumb and an action on the right. */
export function PageHead({ title, sub, back, action }: { title: ReactNode; sub?: ReactNode; back?: { href: string; label: string }; action?: ReactNode }) {
  return (
    <div className="flex items-start gap-4 print:hidden">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {back && (
          <Link href={back.href} className="-ml-1 flex w-fit items-center gap-1 rounded-lg py-1 pr-2 text-[13px] text-ink2 hover:text-ink">
            <Icon name="back" size={16} />
            {back.label}
          </Link>
        )}
        <h1 className="font-display text-[26px] leading-tight font-extrabold lg:text-[28px]">{title}</h1>
        {sub && <p className="text-[13px] text-ink2">{sub}</p>}
      </div>
      {action && <div className="flex flex-none items-center gap-2">{action}</div>}
    </div>
  );
}

/** Red box with the server's sentence and a retry. */
export function LoadError({ error, onRetry, what = "this" }: { error: ApiError | Error | null; onRetry: () => void; what?: string }) {
  return (
    <Banner tone="bad" icon="report" title={`We couldn't load ${what}`} action={<Button size="sm" kind="secondary" icon="refresh" onClick={onRetry}>Try again</Button>}>
      {error?.message ?? "Something went wrong."}
    </Banner>
  );
}

/** Desktop empty card (T11, T14, T15 empty): grey block, white icon tile, title, line, action. */
export function EmptyCard({ glyph, title, children, action }: { glyph: Glyph; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[24px] bg-raised px-6 py-8 lg:px-11 lg:py-11">
      <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-surface">
        <Icon name={glyph} size={20} />
      </span>
      <h2 className="font-display text-[26px] leading-tight font-extrabold">{title}</h2>
      {children && <p className="max-w-[430px] text-[15px] leading-relaxed text-ink2">{children}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

/** Bordered white card with an optional heading. */
export function Panel({ title, children, className = "" }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col gap-3 rounded-[20px] border-[1.5px] border-line bg-surface p-4 lg:p-5 ${className}`}>
      {title && <h2 className="text-[16px] font-bold">{title}</h2>}
      {children}
    </section>
  );
}

/** Label, value on the right, and a bar under it (weakest topics, by paper, by topic). */
export function TopicBar({ name, value, pct }: { name: ReactNode; value: ReactNode; pct: number }) {
  return (
    <div className="flex flex-col gap-2 py-1.5">
      <div className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="min-w-0 truncate">{name}</span>
        <strong className="flex-none tabular">{value}</strong>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-raised2">
        <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
      </div>
    </div>
  );
}

/**
 * Table frame: grey header strip, hairlines between rows. Tablets scroll it sideways; on phones each
 * row is a card with the column names beside the values (.rtable in globals.css).
 */
export function Table({ head, children, align = [] }: { head: ReactNode[]; children: ReactNode; align?: ("l" | "r")[] }) {
  const labels = labelsOf(head);
  const rows = Children.toArray(children).map((r) =>
    isValidElement(r) && r.type === "tr" ? cloneElement(r as ReactElement<{ children?: ReactNode }>, undefined, ...labelCells((r.props as { children?: ReactNode }).children, labels)) : r,
  );
  return (
    <div className="rtable-wrap -mx-5 overflow-x-auto px-5 lg:mx-0 lg:px-0">
      <table className="rtable w-full min-w-[640px] border-separate border-spacing-0 text-[14px]">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th
                key={i}
                scope="col"
                className={`h-[34px] bg-raised px-3 text-[12px] font-semibold whitespace-nowrap text-ink2 first:rounded-l-[12px] last:rounded-r-[12px] ${align[i] === "r" ? "text-right" : "text-left"}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:h-[46px] [&_td]:border-b [&_td]:border-line [&_td]:px-3">{rows}</tbody>
      </table>
    </div>
  );
}

export function NoteTag({ note }: { note: Pick<Note, "status" | "cards"> }) {
  switch (note.status) {
    case "processing":
      return <Tag tone="grey">Being read</Tag>;
    case "in_review":
      return <Tag tone="sky">In review</Tag>;
    case "live":
      return <Tag tone="ok">{note.cards ? `Live, ${note.cards} cards` : "Live"}</Tag>;
    case "sent_back":
      return <Tag tone="bad">Sent back</Tag>;
    case "rejected":
      return <Tag tone="bad">Not used</Tag>;
    default:
      return <Tag tone="bad">Couldn&apos;t read</Tag>;
  }
}

/** Trend column: falling and quiet in amber, rising in green; words always, not colour alone. */
export function TrendTag({ s }: { s: Pick<CentreStudent, "trend" | "trendPoints" | "lastActive" | "sharing"> }) {
  if (!s.sharing) return <span className="text-ink3">Not sharing scores</span>;
  const quiet = daysAgo(s.lastActive);
  if (s.trend === "down") return <Tag tone="warn">Scores falling</Tag>;
  if (quiet != null && quiet >= 5) return <Tag tone="warn">Quiet {quiet} days</Tag>;
  if (s.trend === "up") return <Tag tone="ok">{s.trendPoints ? `Up ${s.trendPoints} points` : "Going up"}</Tag>;
  if (s.trend === "flat") return <Tag tone="grey">Steady</Tag>;
  return <Tag tone="grey">Few tests yet</Tag>;
}

/** Sky poster preview (T8, T17) with the QR, the code and the centre's name. */
export function PosterCard({ link, code, name, line, wide }: { link: string; code: string; name: string; line?: string; wide?: boolean }) {
  return (
    <div className="flex flex-col rounded-[24px] bg-sky p-6 text-navy lg:p-5">
      <Logo size={wide ? 26 : 30} variant="navy" />
      <h2 className={`font-display leading-[1.05] font-extrabold tracking-[-0.03em] ${wide ? "mt-6 text-[38px]" : "mt-14 text-[44px] lg:mt-14 lg:text-[34px]"}`}>Practise the real exam</h2>
      {line && <p className="mt-3 text-[17px] leading-snug lg:text-[14px]">{line}</p>}
      <div className={`flex items-center gap-4 ${wide ? "mt-7" : "mt-16 lg:mt-14"}`}>
        <span className="flex-none rounded-[16px] bg-white p-3 lg:p-2.5">
          <QrCode value={link} size={wide ? 96 : 120} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-[14px] lg:text-[12px]">Scan, or type</span>
          <strong className="truncate font-display text-[36px] leading-tight font-extrabold lg:text-[26px]">{code}</strong>
          <span className="text-[14px] font-bold lg:text-[12px]">{name}</span>
        </span>
      </div>
    </div>
  );
}

/** Round initials badge in grey (attention list, people list). */
export function Initials({ text, size = 44 }: { text: string; size?: number }) {
  return (
    <span className="flex flex-none items-center justify-center rounded-full bg-raised text-[13px] font-bold text-ink" style={{ width: size, height: size }} aria-hidden>
      {text}
    </span>
  );
}

/** Centre logo if there is one, else initials on sun. */
export function CentreBadge({ logoUrl, initials, size = 64 }: { logoUrl?: string | null; initials: string; size?: number }) {
  if (logoUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logoUrl} alt="" width={size} height={size} className="flex-none rounded-full bg-surface object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="flex flex-none items-center justify-center rounded-full bg-sun font-bold text-navy" style={{ width: size, height: size, fontSize: Math.max(12, size * 0.22) }} aria-hidden>
      {initials}
    </span>
  );
}

export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4">
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  );
}
