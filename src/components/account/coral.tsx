"use client";
import type { ReactNode } from "react";

/**
 * The coral screens (challenge a friend, challenge received, friend invite). Coral, navy and white
 * stay the same in light and dark mode, as drawn.
 */
export function Coral({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="flex min-h-dvh flex-col bg-coral text-navy" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }} aria-label={label}>
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-3 pb-5 lg:max-w-[900px] lg:justify-center lg:px-12 lg:py-16">{children}</div>
    </div>
  );
}

/** Navy button that stays navy on coral and sky in both themes. */
export const NAVY_BTN = "!bg-navy !text-white hover:!bg-[#1b3a5c] lg:w-[168px] lg:flex-none";
