import type { CSSProperties } from "react";

/*
 * Server-rendered copies of the QA monogram for the marketing site (loader, ghost wordmark, footer).
 * Same geometry as src/components/ui/logo.tsx (a 260 × 144 box); kept here so these large, decorative
 * uses need no client JavaScript. Pass a unique `id` per page for the clip path.
 */

export const QA = {
  clip: "M-4 -12H162L96 156H-4Z",
  ring: "M72 0a72 72 0 1 0 0.01 0ZM72 36a36 36 0 1 1-0.01 0Z",
  tail: "M64 84 78 70 104 96 90 110Z",
  a: "M110 144 167 2H207L260 144H222L213 118H158L149 144Z",
  wedge: "M167 95H204L213 118H158Z",
} as const;

/** The QA monogram. Ink follows `currentColor`; the wedge is coral unless `wedge` says otherwise. */
export function QaMark({ id, className, style, wedge = "#ff6945" }: { id: string; className?: string; style?: CSSProperties; wedge?: string }) {
  return (
    <svg viewBox="0 0 260 144" className={className} style={{ display: "block", overflow: "visible", ...style }} aria-hidden>
      <defs>
        <clipPath id={id}>
          <path d={QA.clip} />
        </clipPath>
      </defs>
      <path clipPath={`url(#${id})`} fillRule="evenodd" fill="currentColor" d={QA.ring} />
      <path fill="currentColor" d={QA.tail} />
      <path fill="currentColor" d={QA.a} />
      <path fill={wedge} d={QA.wedge} />
    </svg>
  );
}

/** "IntelQA" set large: Onest ExtraBold "Intel" and the monogram at cap height. Size it with font-size. */
export function Wordmark({ id, className, wedge }: { id: string; className?: string; wedge?: string }) {
  return (
    <span className={`inline-flex items-baseline whitespace-nowrap ${className ?? ""}`} aria-hidden>
      <span style={{ fontWeight: 800, letterSpacing: "-0.055em" }}>Intel</span>
      <QaMark id={id} wedge={wedge} style={{ height: "0.72em", width: `${(0.72 * 260) / 144}em`, marginLeft: "0.01em", flex: "none" }} />
    </span>
  );
}
