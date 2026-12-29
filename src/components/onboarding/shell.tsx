"use client";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { Logo, Mark } from "@/components/ui/logo";
import { siteUrl } from "@/lib/hosts";

export const TAGLINE = "Past questions, real exam conditions.";
export const SUPPORT_EMAIL = "support@intelqa.app";


/**
 * Layout for every "getting in" and setup screen (A5–A13, B1–B20).
 * Phones: one column, the main button pinned to the bottom. Desktop: the form in a 480px column on
 * the left half with the logo above it, and the sky panel with the QA mark on the right.
 */
export function AuthShell({ top, children, actions }: { top?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full bg-bg">
      <div className="flex min-h-dvh w-full flex-col lg:w-1/2" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-[22px] pb-6 lg:px-0 lg:pb-12">
          <div className="hidden pt-10 lg:block">
            <Logo size={34} />
          </div>
          <div className="flex flex-1 flex-col lg:justify-center lg:py-10">
            {top && <div className="flex min-h-14 items-center justify-between pt-2 lg:pt-0">{top}</div>}
            <div className="flex flex-col">{children}</div>
            {actions && <div className="mt-auto flex flex-col gap-3 pt-6 lg:mt-6 lg:pt-0" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>{actions}</div>}
          </div>
          <a href={siteUrl("/")} className="mt-4 inline-flex min-h-10 items-center justify-center text-[14px] font-semibold text-ink2 hover:text-ink">IntelQA website</a>
        </div>
      </div>
      <aside className="sticky top-0 hidden h-dvh w-1/2 flex-none flex-col items-center bg-sky text-navy lg:flex" aria-hidden>
        <div className="flex w-full flex-1 items-center justify-center">
          <span className="block w-[72%] max-w-[600px] [&>svg]:h-auto [&>svg]:w-full">
            <Mark size={144} variant="navy" />
          </span>
        </div>
        <span className="pb-14 text-[20px] font-bold">{TAGLINE}</span>
      </aside>
    </div>
  );
}

/** Back arrow at the top left of a step. */
export function BackButton({ onClick, label = "Back" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="-ml-2.5 flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-raised focus-visible:ring-2 focus-visible:ring-ink">
      <Icon name="back" size={24} />
    </button>
  );
}

/** Headline and the grey line under it. */
export function Heading({ title, sub, className = "" }: { title: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-2 pt-4 pb-6 lg:pt-2 ${className}`}>
      <h1 className="font-display text-[34px] text-ink lg:text-[32px]" style={{ textWrap: "balance" }}>{title}</h1>
      {sub && <p className="text-[17px] leading-snug text-ink3 lg:text-[16px]">{sub}</p>}
    </div>
  );
}

/** A1: the splash while the app shell loads. Sky with the QA mark; the line sits at the bottom on phones. */
export function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-between bg-sky pb-12 text-navy lg:justify-center lg:gap-12 lg:pb-0" role="status" aria-label="IntelQA is loading">
      <span className="lg:hidden" />
      <span className="block w-[200px] lg:w-[420px] [&>svg]:h-auto [&>svg]:w-full">
        <Mark size={144} variant="navy" />
      </span>
      <span className="text-center text-[20px] leading-snug font-bold lg:text-[18px]">
        Past questions,
        <br className="lg:hidden" /> real exam conditions.
      </span>
    </div>
  );
}
