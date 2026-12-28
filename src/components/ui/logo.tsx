"use client";
import { useId } from "react";

/**
 * The IntelQA mark and wordmark from the redesign: a heavy "QA" monogram whose A carries a coral
 * wedge in its counter. The wordmark sets "Intel" in Onest ExtraBold in front of the monogram.
 * Geometry is drawn on a 260 × 144 box traced from the splash screen.
 */

type Variant = "theme" | "navy" | "white" | "color" | "violet" | "dark";

const COLORS: Record<Variant, { ink: string; dot: string }> = {
  theme: { ink: "var(--logo-ink)", dot: "var(--logo-dot)" },
  navy: { ink: "#0C2947", dot: "#FF6945" },
  color: { ink: "#0C2947", dot: "#FF6945" },
  white: { ink: "#FFFFFF", dot: "#FF6945" },
  violet: { ink: "#FFFFFF", dot: "#FF6945" },
  dark: { ink: "#FFFFFF", dot: "#FF6945" },
};

/** Q ring, clipped where the A's left leg passes, plus its tail; the A with its coral counter. */
function QaPaths({ ink, dot, id }: { ink: string; dot: string; id: string }) {
  return (
    <>
      <defs>
        <clipPath id={id}>
          <path d="M-4 -12H162L96 156H-4Z" />
        </clipPath>
      </defs>
      <path clipPath={`url(#${id})`} fillRule="evenodd" style={{ fill: ink }} d="M72 0a72 72 0 1 0 0.01 0ZM72 36a36 36 0 1 1-0.01 0Z" />
      <path style={{ fill: ink }} d="M64 84 78 70 104 96 90 110Z" />
      <path style={{ fill: ink }} d="M110 144 167 2H207L260 144H222L213 118H158L149 144Z" />
      <path style={{ fill: dot }} d="M167 95H204L213 118H158Z" />
    </>
  );
}

/** The QA monogram on its own (app icon, splash, favicons). `size` is its height. */
export function Mark({ size = 48, variant = "theme" }: { size?: number; variant?: Variant }) {
  const c = COLORS[variant];
  const id = "iq" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 260 144" height={size} width={(size * 260) / 144} style={{ display: "block", overflow: "visible" }} aria-hidden>
      <QaPaths ink={c.ink} dot={c.dot} id={id} />
    </svg>
  );
}

/** "IntelQA" wordmark. `size` is the font size; the monogram matches the cap height of "Intel". */
export function Logo({ size = 24, variant = "theme" }: { size?: number; variant?: Variant; tag?: boolean }) {
  const c = COLORS[variant];
  const id = "iq" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <span
      role="img"
      aria-label="IntelQA"
      style={{ display: "inline-flex", alignItems: "baseline", fontSize: size, lineHeight: 1, whiteSpace: "nowrap", color: c.ink }}
    >
      <span style={{ fontFamily: "var(--font-sans)", fontWeight: 800, letterSpacing: "-0.04em" }}>Intel</span>
      <svg viewBox="0 0 260 144" style={{ height: "0.72em", width: `${(0.72 * 260) / 144}em`, marginLeft: "0.02em", overflow: "visible", flex: "none" }} aria-hidden>
        <QaPaths ink={c.ink} dot={c.dot} id={id} />
      </svg>
    </span>
  );
}
