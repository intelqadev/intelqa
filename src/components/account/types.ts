import type { Me } from "@/lib/types";

/**
 * Fields the redesign adds to the profile (see the shared contract). Older cached profiles and an
 * API that hasn't shipped them yet leave these undefined, so every screen treats them as optional.
 */
export type Path = "university" | "jamb" | "professional";
export type MeX = Me & {
  path?: Path | null;
  stage?: string | null;
  diet?: { id: string; name: string; startsOn: string; weeksAway: number } | null;
  examDate?: string | null;
  countdown?: { label: string; days: number } | null;
  partner?: { kind: "centre" | "ambassador"; name: string; initials: string; area: string | null; shareScores: boolean | null } | null;
  ambassador?: { partnerId: string; code: string; status: string } | null;
  centreRole?: { partnerId: string; role: string } | null;
};

export type Scorecard = {
  student: { id: string; name: string; initials: string; path: Path | null; stage: string | null; level: number | null; institution: string | null };
  average: number | null;
  tests: number;
  trend: "up" | "down" | "flat" | "few";
  trendPoints: number;
  secondsPerQuestion: number | null;
  last10: { at: string; pct: number }[];
  topics: { name: string; course: string; pct: number; answered: number }[];
  attempts: { id: string; at: string; course: string; mode: string; title: string; score: number; total: number; pct: number; right: number; wrong: number; skipped: number; seconds: number }[];
  lastActive: string | null;
};

type Plan = { id: string; label: string; description?: string | null; priceNaira: number; endsOn: string };

/** GET /premium as the contract describes it, read from either the old or the new response. */
export type PremiumInfo = {
  limitsOn: boolean;
  active: { until: string; label: string | null } | null;
  plan: Plan | null;
  notOnSale: boolean;
  partner: { name: string; initials: string } | null;
  canAddPartner: boolean;
  discount: { code: string; label: string; percentOff: number | null; nairaOff: number | null; priceNaira: number; endsAt: string | null } | null;
  renew: { due: boolean; nextPlans: Plan[] };
  needsEmail: boolean;
  canPay: boolean;
  lastPayment: { amountNaira: number; paidAt: string } | null;
};

type RawPremium = Partial<Omit<PremiumInfo, "plan" | "renew">> & {
  full?: boolean;
  until?: string | null;
  plan?: (Partial<Plan> & { id: string; priceNaira: number; endsOn: string; name?: string }) | null;
  renew?: Partial<PremiumInfo["renew"]>;
};

export function readPremium(raw: RawPremium): PremiumInfo {
  const plan = raw.plan ? { id: raw.plan.id, label: raw.plan.label ?? raw.plan.name ?? "Premium", description: raw.plan.description ?? null, priceNaira: raw.plan.priceNaira, endsOn: raw.plan.endsOn } : null;
  const active = raw.active !== undefined ? raw.active : raw.until ? { until: raw.until, label: null } : null;
  return {
    limitsOn: raw.limitsOn ?? true,
    active,
    plan,
    notOnSale: raw.notOnSale ?? (!plan && !!(raw.limitsOn ?? true)),
    partner: raw.partner ?? null,
    canAddPartner: raw.canAddPartner ?? false,
    discount: raw.discount ?? null,
    renew: { due: raw.renew?.due ?? false, nextPlans: raw.renew?.nextPlans ?? [] },
    needsEmail: raw.needsEmail ?? false,
    canPay: raw.canPay ?? !!plan,
    lastPayment: raw.lastPayment ?? null,
  };
}
