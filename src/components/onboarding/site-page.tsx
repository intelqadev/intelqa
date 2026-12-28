import type { CSSProperties, ReactNode } from "react";
import { SiteShell } from "@/components/site/shell";
import { Words, Wrap } from "@/components/site/ui";

/** Plain reading page on the marketing site (privacy, terms), inside the site's header and footer. */
export function SitePage({ title, intro, current, children }: { title: string; intro?: ReactNode; current?: string; children: ReactNode }) {
  return (
    <SiteShell current={current}>
      <div className="relative isolate">
        <div className="absolute inset-x-0 top-0 -z-[2] h-[560px] bg-gradient-to-b from-[var(--s-wash)] to-transparent" aria-hidden />
        <Wrap>
          <article className="mx-auto flex max-w-[720px] flex-col gap-6 pt-[120px] pb-16 text-[17px] leading-relaxed text-ink2 lg:pt-[184px] [&_h2]:pt-6 [&_h2]:text-[24px] [&_h2]:font-bold [&_h2]:tracking-[-0.02em] [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
            <h1 className="text-[48px] leading-none font-[750] tracking-[-0.05em] text-ink lg:text-[80px]">
              <Words text={title} delay={60} />
            </h1>
            {intro && (
              <p className="s-in text-[19px] text-ink2 lg:text-[21px]" style={{ "--d": "250ms" } as CSSProperties}>
                {intro}
              </p>
            )}
            <div className="s-in flex flex-col gap-6" style={{ "--d": "380ms" } as CSSProperties}>
              {children}
            </div>
          </article>
        </Wrap>
      </div>
    </SiteShell>
  );
}

/** Marks a page whose wording the owner still has to finish. */
export function DraftNote() {
  return (
    <p className="rounded-[14px] bg-flag-tint px-4 py-3 text-[15px] font-semibold text-flag-text">
      Draft: this page is a starting point and has not been checked by a lawyer yet.
    </p>
  );
}
