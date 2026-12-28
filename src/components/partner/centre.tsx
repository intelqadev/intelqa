"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Overview } from "./types";
import { EmptyCard } from "./bits";
import { ButtonLink } from "@/components/ui/button";

type Ctx = { overview: Overview; reload: () => void; owner: boolean };

const CentreCtx = createContext<Ctx | null>(null);

export const CentreProvider = CentreCtx.Provider;

/** The signed-in member's centre, loaded once by the /centre layout. */
export function useCentre() {
  const c = useContext(CentreCtx);
  if (!c) throw new Error("useCentre outside the centre layout");
  return c;
}

/** Earnings, bank, staff, share and profile pages: tutors get this instead (T21). */
export function OwnerOnly({ children }: { children: ReactNode }) {
  const { owner } = useCentre();
  if (owner) return <>{children}</>;
  return (
    <EmptyCard glyph="lock" title="Only the owner sees this" action={<ButtonLink href="/centre/students" size="md">See your students</ButtonLink>}>
      Tutors see students, scorecards and notes. Ask the centre owner if you need something here.
    </EmptyCard>
  );
}
