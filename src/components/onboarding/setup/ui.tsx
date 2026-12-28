"use client";
import type { ReactNode } from "react";
import { CourseTile, StepHeader } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { AuthShell, Heading } from "../shell";

/** One setup step: "Step N of M", the headline, the body, and the buttons (pinned on phones). */
export function StepFrame({
  step,
  of,
  onBack,
  title,
  sub,
  actions,
  children,
}: {
  step?: number;
  of?: number;
  onBack?: () => void;
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <AuthShell actions={actions}>
      {step && of ? <StepHeader step={step} of={of} onBack={onBack} /> : null}
      <Heading title={title} sub={sub} className="pt-6 lg:pt-6" />
      {children}
    </AuthShell>
  );
}

/** Search box with the magnifier, as on "Your school". */
export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <label className="flex h-[56px] items-center gap-3 rounded-[14px] border-[1.5px] border-line bg-surface px-4 transition-colors duration-[120ms] focus-within:border-ink">
      <Icon name="search" size={22} className="text-ink3" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink4"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear the search" className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-ink3 hover:bg-raised">
          <Icon name="close" size={18} />
        </button>
      )}
    </label>
  );
}

/** Small bold heading over a group ("Available now", "Coming soon", "They will see"). */
export function GroupLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`block pb-2.5 text-[15px] font-bold text-ink ${className}`}>{children}</span>;
}

/** The square tick box used in course, subject and paper lists. */
function Box({ on, locked }: { on: boolean; locked?: boolean }) {
  return (
    <span
      className={`flex h-7 w-7 flex-none items-center justify-center rounded-[8px] transition-colors duration-[120ms] ${
        locked ? "bg-ink3 text-white" : on ? "bg-ink text-bg" : "border-[1.5px] border-line bg-surface"
      }`}
      aria-hidden
    >
      {(on || locked) && <Icon name="check" size={16} weight={2.6} />}
    </span>
  );
}

/**
 * A ticked/unticked row with a line under it (B8 courses, B10 subjects, B14 papers).
 * `tile` puts the course tile on the right; `tag` a small grey tag such as "Soon".
 */
export function TickRow({
  title,
  sub,
  on,
  locked,
  disabled,
  onChange,
  tile,
  tag,
}: {
  title: ReactNode;
  sub?: ReactNode;
  on: boolean;
  locked?: boolean;
  disabled?: boolean;
  onChange?: (on: boolean) => void;
  tile?: string;
  tag?: ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on || !!locked}
      aria-disabled={locked || disabled || undefined}
      onClick={() => !locked && !disabled && onChange?.(!on)}
      className="flex min-h-[64px] w-full items-center gap-4 border-b border-line py-3 text-left last:border-0 focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none"
    >
      <Box on={on} locked={locked} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={`text-[18px] font-bold ${disabled && !on ? "text-ink3" : "text-ink"}`}>{title}</span>
        {sub && <span className="text-[15px] leading-snug text-ink3">{sub}</span>}
      </span>
      {tag && <span className="flex-none rounded-[8px] bg-raised px-2.5 py-1.5 text-[14px] font-bold text-ink">{tag}</span>}
      {tile && !tag && <CourseTile code={tile} size={44} />}
    </button>
  );
}

/** Green "found" box (B4 waitlist, B20 partner found). */
export function OkBox({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-[16px] bg-ok-tint px-4 py-4" role="status">
      <Icon name="check" size={22} weight={2.4} className="mt-0.5 text-ok-text" />
      <span className="flex flex-col gap-1">
        <strong className="text-[17px] font-bold text-ok-text">{title}</strong>
        {children && <span className="text-[15px] leading-snug text-ink">{children}</span>}
      </span>
    </div>
  );
}

/** A row in a "Coming soon" list: name, a line under it, something on the right. */
export function SoonRow({ title, sub, right, onClick, label }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; label?: string }) {
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="text-[18px] font-bold text-ink">{title}</strong>
        {sub && <span className="text-[15px] text-ink3">{sub}</span>}
      </span>
      {right}
    </>
  );
  const cls = "flex min-h-[72px] w-full items-center gap-3 border-b border-line py-3 text-left last:border-0";
  return onClick ? (
    <button type="button" onClick={onClick} aria-label={label} className={`${cls} hover:bg-raised/60 focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Grey skeleton list while a step's choices load. */
export function ListSkeleton({ rows = 4, tall }: { rows?: number; tall?: boolean }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className={`skeleton block rounded-[18px] bg-raised ${tall ? "h-[78px]" : "h-[60px]"}`} />
      ))}
    </div>
  );
}
