"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { useApi } from "@/lib/use-api";
import { Banner, Skeleton, Tag } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon, type Glyph } from "@/components/ui/icon";
import { labelCells, labelsOf } from "@/components/ui/table-labels";

/*
 * Building blocks for the admin console (designs K1–K45, table states X7). Pages are a column of
 * these: Header, then a Page with stat tiles, panels and tables. Phones get the same pieces
 * stacked; wide tables scroll sideways rather than squash.
 */

/** Page header: a small back link ("‹ Uploads"), the title, a grey line under it, actions on the right. */
export function Header({
  back,
  title,
  sub,
  eyebrow,
  children,
}: {
  back?: { href: string; label: string };
  title: ReactNode;
  sub?: ReactNode;
  /** Older pages pass a line above the title; it now sits under it, like `sub`. */
  eyebrow?: ReactNode;
  children?: ReactNode;
}) {
  const line = sub ?? eyebrow;
  return (
    <header className="flex flex-none flex-wrap items-start gap-x-6 gap-y-4 px-5 pt-6 pb-5 sm:px-8 lg:px-10 lg:pt-8">
      <div className="flex min-w-0 flex-1 basis-[260px] flex-col gap-1">
        {back && (
          <Link href={back.href} className="-ml-1 flex w-fit items-center gap-1 rounded-md py-1 pr-2 text-[14px] text-ink2 hover:text-ink">
            <Icon name="chevL" size={16} />
            {back.label}
          </Link>
        )}
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] text-ink lg:text-[32px]">{title}</h1>
        {line && <p className="text-[14px] leading-snug text-ink2 lg:text-[15px]">{line}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </header>
  );
}

/** The column under a Header. */
export function Page({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`flex min-w-0 flex-col gap-5 px-5 pb-12 sm:px-8 lg:gap-6 lg:px-10 ${className}`}>{children}</main>;
}

/** Grey number tile: "Papers to review / 4", with an optional red or green line under it. */
export function Stat({ label, value, note, tone, href }: { label: ReactNode; value: ReactNode; note?: ReactNode; tone?: "ok" | "bad"; href?: string }) {
  const body = (
    <>
      <span className="text-[14px] text-ink2 lg:text-[15px]">{label}</span>
      <strong className="font-display text-[30px] leading-none font-extrabold tabular lg:text-[36px]">{value}</strong>
      {note && <span className={`text-[13px] font-bold ${tone === "bad" ? "text-bad-text" : tone === "ok" ? "text-ok-text" : "text-ink2"}`}>{note}</span>}
    </>
  );
  const cls = "flex min-h-[112px] flex-col gap-2.5 rounded-[20px] bg-raised px-5 py-5 lg:min-h-[128px]";
  return href ? <Link href={href} className={`${cls} transition-colors hover:bg-raised2`}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function Stats({ children, cols = 4 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const lg = cols === 4 ? "lg:grid-cols-4" : cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  return <div className={`grid grid-cols-2 gap-3 lg:gap-3.5 ${lg}`}>{children}</div>;
}

/** White card with a hairline border; `title` sits at the top left, `action` on the right. */
export function Panel({ children, className = "", title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-[20px] border-[1.5px] border-line bg-surface ${title ? "flex flex-col gap-4 p-5 lg:p-6" : ""} ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-bold text-ink lg:text-[19px]">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/**
 * Big rounded block for a first-time or finished page: sky ("It is live", "Upload your first past
 * paper") or grey (empty, "Some of this did not load"). A white tile holds the icon.
 */
export function Hero({ tone = "grey", glyph, title, children, action }: { tone?: "sky" | "grey"; glyph: Glyph; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className={`flex flex-col items-start gap-4 rounded-[28px] px-6 py-8 lg:px-11 lg:py-11 ${tone === "sky" ? "bg-sky text-navy" : "bg-raised text-ink"}`}>
      <span className={`flex h-11 w-11 items-center justify-center rounded-[12px] ${tone === "sky" ? "bg-white text-navy" : "bg-surface text-ink"}`}>
        <Icon name={glyph} size={22} />
      </span>
      <h2 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.02em] lg:text-[38px]">{title}</h2>
      {children && <p className={`max-w-[560px] text-[15px] leading-relaxed lg:text-[17px] ${tone === "sky" ? "text-navy" : "text-ink2"}`}>{children}</p>}
      {action && <div className="mt-1 flex flex-wrap items-center gap-3">{action}</div>}
    </div>
  );
}

/** The grey "Some of this did not load" block, with a retry. */
export function LoadError({ onRetry, title = "Some of this did not load", children }: { onRetry: () => void; title?: string; children?: ReactNode }) {
  return (
    <Hero glyph="report" title={title} action={<Button size="md" className="h-12" onClick={onRetry}>Try again</Button>}>
      {children ?? "Your uploads and reviews are safe. Try again, or open a section from the menu."}
    </Hero>
  );
}

/** A red line for a failed action, with an optional retry. */
export function ErrorLine({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <Banner tone="bad" icon="report" action={onRetry ? <Button kind="secondary" size="sm" onClick={onRetry}>Try again</Button> : undefined}>
      {children}
    </Banner>
  );
}

/* ---------- Tables (X7) ---------- */

export type Col = { label: ReactNode; align?: "left" | "right"; className?: string };

/**
 * Grey rounded header row, then rows split by hairlines. Rows hover grey and show a navy ring on
 * keyboard focus. Between a phone and a laptop the table scrolls sideways; on phones each row is a
 * card with the column names beside the values (.rtable in globals.css).
 */
const ColLabels = createContext<string[]>([]);

export function Table({ cols, children, minWidth = 720, className = "" }: { cols: Col[]; children: ReactNode; minWidth?: number; className?: string }) {
  return (
    <div className={`rtable-wrap -mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0 ${className}`}>
      <ColLabels.Provider value={labelsOf(cols.map((c) => c.label))}>
      <table className="rtable w-full border-separate border-spacing-0 text-left text-[14px] lg:text-[15px]" style={{ minWidth }}>
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={`bg-raised px-3 py-3 text-[13px] font-bold whitespace-nowrap text-ink2 lg:px-4 lg:text-[14px] ${i === 0 ? "rounded-l-[12px]" : ""} ${i === cols.length - 1 ? "rounded-r-[12px]" : ""} ${c.align === "right" ? "text-right" : ""} ${c.className ?? ""}`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      </ColLabels.Provider>
    </div>
  );
}

/** A table row; with `href` or `onClick` the whole row opens it (Enter works too). */
export function Row({ href, onClick, children, label }: { href?: string; onClick?: () => void; children: ReactNode; label?: string }) {
  const router = useRouter();
  const labels = useContext(ColLabels);
  const go = href ? () => router.push(href) : onClick;
  const key = (e: KeyboardEvent) => {
    if (go && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      go();
    }
  };
  return (
    <tr
      onClick={go}
      onKeyDown={key}
      tabIndex={go ? 0 : undefined}
      role={go ? "link" : undefined}
      aria-label={label}
      className={`outline-none [&>td]:border-b [&>td]:border-line [&:last-child>td]:border-b-0 ${go ? "cursor-pointer [&>td]:transition-colors [&>td]:duration-[120ms] hover:[&>td]:bg-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink" : ""}`}
    >
      {labelCells(children, labels, "colLabel")}
    </tr>
  );
}

export function Cell({ children, align, strong, muted, className = "", colLabel }: { children?: ReactNode; align?: "left" | "right"; strong?: boolean; muted?: boolean; className?: string; colLabel?: string }) {
  return (
    <td data-label={colLabel} className={`px-3 py-3.5 align-middle lg:px-4 lg:py-4 ${align === "right" ? "text-right tabular" : ""} ${strong ? "font-bold text-ink" : muted ? "text-ink3" : "text-ink"} ${className}`}>
      {children ?? "–"}
    </td>
  );
}

/** Skeleton rows while a table loads. */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-11 w-full rounded-[12px]" />
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  );
}

/** Filter chips row ("All", "Reading", "To review"). */
export function Filters<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0" role="group">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`h-10 flex-none rounded-[12px] px-3.5 text-[14px] font-bold whitespace-nowrap transition-colors duration-[120ms] ${value === o.value ? "bg-chip text-on-chip" : "bg-raised text-ink hover:bg-raised2"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Status tags ---------- */

const STATUS: Record<string, [ComponentProps<typeof Tag>["tone"], string]> = {
  processing: ["grey", "Reading"],
  reading: ["grey", "Reading"],
  in_review: ["sky", "To review"],
  published: ["ok", "Live"],
  failed: ["bad", "Failed"],
  live: ["ok", "Live"],
  hidden: ["bad", "Hidden"],
  unverified: ["warn", "Unverified"],
  draft: ["grey", "Draft"],
  closed: ["grey", "Closed"],
  approved: ["ok", "Approved"],
  flagged: ["warn", "Flagged"],
  unreviewed: ["grey", "To review"],
  paid: ["ok", "Paid"],
  reversed: ["bad", "Reversed"],
  invited: ["warn", "Waiting for setup"],
  setting_up: ["warn", "Waiting for bank"],
  paused: ["grey", "Paused"],
  on: ["ok", "Live"],
  scheduled: ["grey", "Draft"],
  ended: ["grey", "Ended"],
  off: ["grey", "Off"],
  premium: ["sky", "Premium"],
  free: ["grey", "Free"],
  sent_back: ["warn", "Sent back"],
  rejected: ["bad", "Rejected"],
};

/** Status tag in the table style: sky "To review", green "Live", red "Failed", amber "Waiting for bank". */
export function Status({ s, children }: { s: string; children?: ReactNode }) {
  const [tone, label] = STATUS[s] ?? (["grey", s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())] as const);
  return <Tag tone={tone}>{children ?? label}</Tag>;
}

/* ---------- Fields ---------- */

export type AdminCourse = {
  id: string; code: string; title: string; status: string; optionCount: number; negativeMark: number; institution: string; topics: number;
  /** Newer fields: older servers leave them out, and a missing kind means a university course. */
  institutionName?: string; kind?: "university" | "jamb" | "professional"; stage?: string | null; level?: number; compulsory?: boolean;
};

export function useMyCourses() {
  return useApi<{ courses: AdminCourse[] }>("/admin/my-courses");
}

/** Label above any control, with a red error line or a grey hint under it. */
export function Field({ label, hint, error, children, className = "" }: { label: ReactNode; hint?: ReactNode; error?: ReactNode | null; children: ReactNode; className?: string }) {
  return (
    <label className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <span className="text-[14px] font-bold text-ink">{label}</span>
      {children}
      {error ? (
        <span className="flex items-start gap-1.5 text-[14px] font-semibold text-bad-text" role="alert">
          <span className="mt-px"><Icon name="report" size={16} /></span>
          {error}
        </span>
      ) : hint ? (
        <span className="text-[14px] text-ink3">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputCls =
  "h-[52px] w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-surface px-4 text-[16px] text-ink outline-none transition-colors duration-[120ms] placeholder:text-ink4 focus:border-ink disabled:text-ink4 aria-[invalid=true]:border-bad";
export const areaCls =
  "w-full min-w-0 rounded-[14px] border-[1.5px] border-line bg-surface p-4 text-[16px] leading-relaxed text-ink outline-none transition-colors duration-[120ms] placeholder:text-ink4 focus:border-ink";

/** A native select dressed as a field, with the chevron on the right. */
export function Select({ className = "", children, ...rest }: ComponentProps<"select">) {
  return (
    <span className={`relative flex min-w-0 items-center ${className}`}>
      <select {...rest} className={`${inputCls} appearance-none pr-11`}>
        {children}
      </select>
      <span className="pointer-events-none absolute right-4 text-ink"><Icon name="chevD" size={18} /></span>
    </span>
  );
}

/** Sky-when-chosen option card used for "Tutorial centre / Ambassador", "A percentage / A naira amount". */
export function Option({ title, sub, chosen, onClick }: { title: ReactNode; sub?: ReactNode; chosen: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onClick}
      className={`flex min-h-[64px] w-full items-center gap-3 rounded-[16px] px-4 py-3 text-left transition-colors duration-[120ms] ${chosen ? "bg-sky text-navy" : "border-[1.5px] border-line bg-surface text-ink hover:bg-raised"}`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[16px] font-bold">{title}</span>
        {sub && <span className={`text-[14px] ${chosen ? "text-navy/80" : "text-ink3"}`}>{sub}</span>}
      </span>
      {chosen && <Icon name="check" size={20} />}
    </button>
  );
}

/** Label / value rows split by hairlines, as in "Publish this paper?" and "Where it goes". */
export function Facts({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return (
    <dl className="flex flex-col">
      {rows.map(([k, v], i) => (
        <div key={i} className="flex items-center justify-between gap-4 border-b border-line py-3.5 last:border-b-0">
          <dt className="text-[15px] font-bold text-ink">{k}</dt>
          <dd className="text-right text-[15px] font-bold text-ink tabular">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Primary page action sized like the designs (48px). */
export function Action(props: ComponentProps<typeof ButtonLink>) {
  return <ButtonLink size="md" {...props} className={`h-12 ${props.className ?? ""}`} />;
}

/* ---------- Formatting ---------- */

export function naira(n: number | null | undefined) {
  return n == null ? "–" : `₦${Math.round(n).toLocaleString("en-NG")}`;
}

/** "24 December", or "24 December 2025" when not this year. */
export function dayMonth(iso: string | Date | null | undefined) {
  if (!iso) return "–";
  const d = new Date(iso);
  const same = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(same ? {} : { year: "numeric" }) });
}

/** "Today, 8:02", "Yesterday", "24 December". */
export function when(iso: string | Date | null | undefined, withTime = true) {
  if (!iso) return "–";
  const d = new Date(iso);
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  if (days <= 0) return withTime ? `Today, ${d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}` : "Today";
  if (days === 1) return "Yesterday";
  if (days < 7 && !withTime) return `${days} days ago`;
  return dayMonth(d);
}

export function ago(iso: string | Date) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 172800) return "Yesterday";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** "2 days", "6 hours", "1 hour": how long something has waited. */
export function waited(iso: string | Date) {
  const h = Math.max(0, (Date.now() - new Date(iso).getTime()) / 3600000);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"}`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"}`;
}

/** Turn an ApiError (or anything) into a sentence for the screen. */
export function errText(e: unknown) {
  return e instanceof Error ? e.message : "Something went wrong. Try again.";
}
