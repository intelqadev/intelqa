"use client";
import Link from "next/link";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Icon, Spinner, type Glyph } from "./icon";

/* Controls from the state sheets in "IntelQA Screens/Control states" (X3, X4, X5). */

const FIELD =
  "h-[52px] w-full rounded-[14px] border-[1.5px] bg-surface px-4 text-[16px] text-ink outline-none transition-colors duration-[120ms] placeholder:text-ink4 disabled:bg-surface disabled:text-ink4";

/**
 * Text field (X3): label above, then one of `error` (red border and a warning line), `checking`
 * (spinner, "Looking up this code"), `accepted` (tick, green line) or a grey `hint`. Say what is
 * wrong and how to fix it, right under the field.
 */
export function Field({
  label,
  hint,
  error,
  checking,
  accepted,
  password,
  className = "",
  ...input
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Text under the field while checking, e.g. "Looking up this code". */
  checking?: ReactNode | true;
  /** Text under the field once accepted, e.g. "FinePoint Tutors, Lekki". */
  accepted?: ReactNode | true;
  password?: boolean;
  className?: string;
} & Omit<ComponentProps<"input">, "className">) {
  const [show, setShow] = useState(false);
  const border = error ? "border-bad focus:border-bad" : "border-line focus:border-ink";
  return (
    <label className={`flex flex-col gap-2 ${className}`}>
      {label && <span className={`text-[14px] font-bold ${input.disabled ? "text-ink4" : "text-ink"}`}>{label}</span>}
      <span className="relative flex items-center">
        <input
          {...input}
          type={password ? (show ? "text" : "password") : input.type}
          aria-invalid={error ? true : undefined}
          className={`${FIELD} ${border} ${password || checking || accepted ? "pr-12" : ""}`}
        />
        {password && (
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 flex h-10 w-10 items-center justify-center rounded-full text-ink2 hover:bg-raised">
            <Icon name={show ? "eyeOff" : "eye"} size={20} />
          </button>
        )}
        {!password && checking && <span className="absolute right-4 text-ink3"><Spinner size={18} /></span>}
        {!password && !checking && accepted && <span className="absolute right-4 text-ok-text"><Icon name="check" size={20} /></span>}
      </span>
      {error ? (
        <span className="flex items-start gap-1.5 text-[14px] font-semibold text-bad-text" role="alert">
          <span className="mt-px"><Icon name="report" size={16} /></span>
          {error}
        </span>
      ) : checking && checking !== true ? (
        <span className="text-[14px] text-ink3">{checking}</span>
      ) : accepted && accepted !== true ? (
        <span className="text-[14px] font-semibold text-ok-text">{accepted}</span>
      ) : hint ? (
        <span className="text-[14px] text-ink3">{hint}</span>
      ) : null}
    </label>
  );
}

/** Digits in the email sign-in code. Must match Supabase › Authentication › Email OTP length. */
export const OTP_LENGTH = 8;

/** One box per digit of the email code. Paste fills them all; typing moves on, backspace moves back. */
export function CodeBoxes({ value, onChange, length = OTP_LENGTH, error, disabled, autoFocus }: { value: string; onChange: (v: string) => void; length?: number; error?: boolean; disabled?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");
  const set = (i: number, d: string) => {
    const next = (value.slice(0, i) + d + value.slice(i + 1)).replace(/\D/g, "").slice(0, length);
    onChange(next);
  };
  return (
    <div className={`flex ${length > 6 ? "gap-1.5 sm:gap-2" : "gap-2.5"}`} role="group" aria-label="Code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={error || undefined}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            if (raw.length > 1) {
              onChange((value.slice(0, i) + raw).slice(0, length));
              refs.current[Math.min(length - 1, i + raw.length)]?.focus();
              return;
            }
            set(i, raw);
            if (raw) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) {
              set(i - 1, "");
              refs.current[i - 1]?.focus();
            }
          }}
          className={`h-[56px] w-full min-w-0 max-w-[52px] rounded-[12px] border-[1.5px] bg-surface text-center text-[22px] font-bold text-ink outline-none transition-colors focus:border-ink ${error ? "border-bad" : "border-line"}`}
        />
      ))}
    </div>
  );
}

/**
 * Choice card (X4): white with a grey border; chosen gets sky and a tick; "not open yet" is greyed
 * with a sub line such as "Coming soon". Use `glyph` for the icon on the left (setup paths).
 */
export function Choice({
  title,
  sub,
  glyph,
  chosen,
  soon,
  onClick,
  right,
}: {
  title: ReactNode;
  sub?: ReactNode;
  glyph?: Glyph;
  chosen?: boolean;
  soon?: boolean;
  onClick?: () => void;
  right?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={soon && !onClick}
      aria-pressed={chosen}
      className={`flex w-full items-center gap-4 rounded-[18px] px-5 py-4 text-left transition-colors duration-[120ms] ${
        chosen ? "bg-sky text-navy" : soon ? "border-[1.5px] border-line text-ink4" : "border-[1.5px] border-line bg-surface text-ink hover:bg-raised"
      }`}
    >
      {glyph && <Icon name={glyph} size={24} />}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[17px] font-bold">{title}</span>
        {sub && <span className={`text-[15px] ${chosen ? "text-navy/80" : soon ? "text-ink4" : "text-ink3"}`}>{sub}</span>}
      </span>
      {right}
      {chosen && <Icon name="check" size={22} />}
    </button>
  );
}

/** Checkbox row (X4). `locked` shows a grey tick that can't change ("Use of English, Compulsory"). */
export function Check({ title, sub, on, locked, onChange }: { title: ReactNode; sub?: ReactNode; on: boolean; locked?: boolean; onChange?: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-disabled={locked}
      onClick={() => !locked && onChange?.(!on)}
      className="flex w-full items-center gap-4 py-2.5 text-left"
    >
      <span
        className={`flex h-6 w-6 flex-none items-center justify-center rounded-[7px] transition-colors duration-[120ms] ${
          locked ? "bg-ink3 text-white" : on ? "bg-ink text-bg" : "border-[1.5px] border-line bg-surface"
        }`}
      >
        {(on || locked) && <Icon name="check" size={15} weight={2.6} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`text-[16px] font-bold ${locked ? "text-ink3" : "text-ink"}`}>{title}</span>
        {sub && <span className={`text-[14px] ${locked ? "text-ink4" : "text-ink3"}`}>{sub}</span>}
      </span>
    </button>
  );
}

/** Switch (X4): moves as well as changing colour; while `saving` a spinner sits to its left. */
export function Switch({ on, onChange, label, sub, saving, disabled }: { on: boolean; onChange: (on: boolean) => void; label: ReactNode; sub?: ReactNode; saving?: boolean; disabled?: boolean }) {
  return (
    <div className="flex items-center gap-4 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[16px] font-bold text-ink">{label}</span>
        {(saving || sub) && <span className="text-[14px] text-ink3">{saving ? "Saving" : sub}</span>}
      </span>
      {saving && <span className="text-ink3"><Spinner size={16} /></span>}
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={typeof label === "string" ? label : undefined}
        disabled={disabled || saving}
        onClick={() => onChange(!on)}
        className={`relative h-[28px] w-[46px] flex-none rounded-full transition-colors duration-200 ${on ? "bg-ink" : "bg-raised2"}`}
      >
        <span className={`absolute top-[3px] left-[3px] h-[22px] w-[22px] rounded-full bg-bg shadow transition-transform duration-200 ease-out ${on ? "translate-x-[18px]" : ""}`} />
      </button>
    </div>
  );
}

/** Course tile colours: each course keeps one, picked from its code. */
const TILES = ["bg-sky", "bg-mint", "bg-sun", "bg-[#ffc2b0]", "bg-raised2"] as const;
export function tileFor(code: string) {
  const n = [...code].reduce((s, c) => s + c.charCodeAt(0), 0);
  return TILES[n % TILES.length];
}

/** Square course tile with the subject letters, e.g. "MTH". */
export function CourseTile({ code, size = 48, muted, tone }: { code: string; size?: number; muted?: boolean; tone?: string }) {
  const letters = code.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || code.slice(0, 3);
  return (
    <span
      className={`flex flex-none items-center justify-center rounded-[14px] font-bold text-navy ${tone ?? tileFor(code)} ${muted ? "opacity-45" : ""}`}
      style={{ width: size, height: size, fontSize: size * 0.27 }}
      aria-hidden
    >
      {letters}
    </span>
  );
}

/**
 * Course row (X5): tile, code, a sub line, and something on the right (rank "14th", a tick for saved,
 * "Stop", "Retry", "Soon"). `bad` turns the sub line red; `muted` greys the row (offline, not saved).
 */
export function CourseRow({
  code,
  title,
  sub,
  right,
  href,
  onClick,
  bad,
  muted,
  progress,
}: {
  code: string;
  title?: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  href?: string;
  onClick?: () => void;
  bad?: boolean;
  muted?: boolean;
  /** 0–100 while downloading; shows a bar under the row. */
  progress?: number;
}) {
  const body = (
    <>
      <span className="flex items-center gap-4">
        <CourseTile code={code} muted={muted} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={`truncate text-[17px] font-bold ${muted ? "text-ink4" : "text-ink"}`}>{title ?? code}</span>
          {sub && <span className={`text-[15px] ${bad ? "text-bad-text" : muted ? "text-ink4" : "text-ink3"}`}>{sub}</span>}
        </span>
        {right && <span className="flex-none text-[17px] font-bold text-ink">{right}</span>}
      </span>
      {progress != null && (
        <span className="mt-3 block h-1.5 w-full overflow-hidden rounded-full bg-raised2">
          <span className="block h-full rounded-full bg-ink" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </span>
      )}
    </>
  );
  const cls = "-mx-3 block rounded-[16px] px-3 py-3 transition-colors duration-[120ms] active:bg-raised hover:bg-raised";
  if (href) return <Link href={href} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} w-[calc(100%+24px)] text-left`}>{body}</button>;
  return <div className="py-3">{body}</div>;
}

/** Step header for setup flows: back arrow, "Step 1 of 6" and a progress bar. */
export function StepHeader({ step, of, onBack }: { step: number; of: number; onBack?: () => void }) {
  return (
    <div className="flex flex-col gap-3 pt-2">
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Back" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised">
          <Icon name="back" size={24} />
        </button>
      ) : (
        <span className="h-11" />
      )}
      <span className="text-[15px] font-bold text-ink">Step {step} of {of}</span>
      <span className="block h-2 w-full overflow-hidden rounded-full bg-raised2" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={of}>
        <span className="block h-full rounded-full bg-ink transition-[width] duration-300 ease-out" style={{ width: `${(step / of) * 100}%` }} />
      </span>
    </div>
  );
}
