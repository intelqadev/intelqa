import type { CSSProperties } from "react";
import { QA } from "./brand";
import { LOADER_MS } from "./loader-config";

/*
 * The 4-second opening on the marketing site's home page.
 *
 * Rendered on the server and driven only by CSS (site.css, "Loader"), so the page never shows before it
 * and it still leaves on time if JavaScript fails. The inline script runs before first paint: when the
 * visitor came from another page of the site (or pressed Back), it marks <html> with data-s-skip and
 * the loader never appears. Scroll is locked by the same CSS clock.
 */

const skipScript = `(function(){try{var d=document.documentElement,n=performance.getEntriesByType("navigation")[0],t=n&&n.type,r=document.referrer,s=false;if(t==="back_forward")s=true;else if(r&&t!=="reload"){s=new URL(r).origin===location.origin}if(s)d.setAttribute("data-s-skip","")}catch(e){}})();`;

const LINES = ["Past questions", "Real exam conditions", "Every answer explained"];

/** Sets the loader length on the page root so the loader and the hero's entrance share one clock. */
export const loaderStyle = { "--s-loader-ms": `${LOADER_MS}ms` } as CSSProperties;

export function SiteLoader() {
  return (
    <>
      <script
        // The server sends a runnable script; on the client React sees text/plain, so nothing re-runs.
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: skipScript }}
      />
      <div className="s-loader" aria-hidden>
        <div className="s-ld-inner">
          <div className="s-ld-top">
            <span>IntelQA</span>
            <span className="s-ld-paths">University · JAMB · ICAN · CIPM</span>
          </div>

          <div className="s-ld-mark">
            <svg viewBox="-6 -6 272 156" className="s-ld-svg">
              <defs>
                <clipPath id="s-ld-clip">
                  <path d={QA.clip} />
                </clipPath>
              </defs>
              {/* Outline that draws itself, then the solid mark fades in over it. */}
              <g className="s-ld-stroke" fill="none">
                <path clipPath="url(#s-ld-clip)" d={QA.ring} pathLength={1} />
                <path d={QA.tail} pathLength={1} />
                <path d={QA.a} pathLength={1} />
              </g>
              <g className="s-ld-fill">
                <path clipPath="url(#s-ld-clip)" fillRule="evenodd" d={QA.ring} />
                <path d={QA.tail} />
                <path d={QA.a} />
              </g>
              <path className="s-ld-wedge" d={QA.wedge} />
            </svg>
            <span className="s-ld-tag">Sit the exam before the exam.</span>
          </div>

          <div className="s-ld-bottom">
            <div className="s-ld-count">
              <span className="s-ld-num" />
              <span className="s-ld-pct">%</span>
            </div>
            <div className="s-ld-lines">
              <span className="s-ld-track">
                {LINES.map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </span>
            </div>
          </div>
          <span className="s-ld-bar" />
        </div>
      </div>
    </>
  );
}
