"use client";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon, Spinner, type Glyph } from "./icon";

/**
 * Button kinds from the "Button states" sheet: primary (navy), secondary (outlined), quiet (text),
 * sky and danger. Taps fill in 120 ms with no bounce; while working the button keeps its width and
 * says what it is doing (pass `loading` and, if the words change, `working="Saving"`).
 * The older kind names map onto the new set so nothing breaks while screens move over.
 */
const KINDS = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover active:bg-[#3d5066]",
  secondary: "bg-surface text-ink border-[1.5px] border-line hover:bg-raised active:bg-raised2",
  quiet: "bg-transparent text-ink hover:bg-raised active:bg-raised2",
  sky: "bg-sky text-navy hover:bg-sky-hover active:brightness-95",
  danger: "bg-bad text-white hover:bg-bad-hover active:brightness-90",
  light: "bg-white text-navy hover:bg-[#e6ebf0]",
  // Older names, kept so screens not yet redrawn still render sensibly.
  outline: "bg-surface text-ink border-[1.5px] border-line hover:bg-raised",
  tonal: "bg-sky text-navy hover:bg-sky-hover",
  ghost: "bg-transparent text-ink hover:bg-raised",
  dangerGhost: "bg-transparent text-bad-text hover:bg-bad-tint",
  highlight: "bg-sky text-navy hover:bg-sky-hover",
  inverse: "bg-accent text-on-accent hover:bg-accent-hover",
  onAccent: "bg-white text-navy hover:bg-[#e6ebf0]",
} as const;

const SIZES = {
  lg: "h-[52px] min-h-[52px] rounded-[14px] text-[16px] px-6",
  md: "h-11 min-h-11 rounded-[12px] text-[15px] px-4",
  sm: "h-9 min-h-9 rounded-[10px] text-[14px] px-3",
} as const;

export type ButtonKind = keyof typeof KINDS;

type Common = {
  kind?: ButtonKind;
  size?: keyof typeof SIZES;
  icon?: Glyph;
  iconRight?: Glyph;
  full?: boolean;
  loading?: boolean;
  /** Words shown while `loading`, e.g. "Saving". Defaults to the label. */
  working?: ReactNode;
  children: ReactNode;
  className?: string;
};

function classes({ kind = "primary", size = "lg", full, className }: Common, disabled?: boolean) {
  return [
    "caps inline-flex items-center justify-center gap-2 whitespace-nowrap select-none transition-colors duration-[120ms]",
    SIZES[size],
    disabled ? (kind === "quiet" || kind === "ghost" ? "bg-transparent text-ink4" : "bg-raised text-ink3 border-0") : KINDS[kind],
    full ? "w-full flex-1" : "",
    className ?? "",
  ].join(" ");
}

function Inner({ icon, iconRight, loading, working, children, size = "lg" }: Common) {
  const s = size === "sm" ? 16 : 18;
  return (
    <>
      {loading ? <Spinner size={s} /> : icon ? <Icon name={icon} size={s} /> : null}
      <span className="truncate">{loading && working ? working : children}</span>
      {!loading && iconRight && <Icon name={iconRight} size={s} />}
    </>
  );
}

export function Button(props: Common & Omit<ComponentProps<"button">, "children" | "className">) {
  const { kind, size, icon, iconRight, full, loading, working, children, className, disabled, ...rest } = props;
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={classes({ kind, size, full, className, children }, disabled && !loading)}
    >
      <Inner {...{ icon, iconRight, loading, working, children, size }} />
    </button>
  );
}

export function ButtonLink(props: Common & { href: string; replace?: boolean; external?: boolean }) {
  const { kind, size, icon, iconRight, full, children, className, href, replace, external } = props;
  if (external) {
    return (
      <a href={href} className={classes({ kind, size, full, className, children })}>
        <Inner {...{ icon, iconRight, children, size }} />
      </a>
    );
  }
  return (
    <Link href={href} replace={replace} className={classes({ kind, size, full, className, children })}>
      <Inner {...{ icon, iconRight, children, size }} />
    </Link>
  );
}
