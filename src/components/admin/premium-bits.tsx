"use client";
import { useApi } from "@/lib/use-api";

export type PlanPath = "university" | "jamb" | "professional";
export type Plan = {
  id: string;
  name: string;
  priceNaira: number;
  startsOn?: string | null;
  endsOn: string;
  onSale: boolean;
  ended: boolean;
  paid: number;
  naira: number;
  /** Contract additions; older servers leave them out. */
  path?: PlanPath;
  label?: string | null;
  description?: string | null;
  institutionId?: string | null;
  institution?: string | null;
};
export type Payment = { id: string; reference: string; amountNaira: number; status: "pending" | "paid" | "failed"; channel: string | null; note: string | null; createdAt: string; plan: string; student: string | null; contact: string | null };
export type Grant = { id: string; source: "paystack" | "admin"; until: string; note: string | null; revokedAt: string | null; createdAt: string; student: string | null; contact: string | null };
export type PremiumData = {
  limitsOn: boolean;
  paymentsReady: boolean;
  /** People with Premium now. */
  students: number;
  /** All students, when the server sends it. */
  totalStudents?: number;
  plans: Plan[];
  payments: Payment[];
  grants: Grant[];
};

export const PATHS: Record<PlanPath, { label: string; per: string }> = {
  university: { label: "University", per: "Per semester" },
  jamb: { label: "JAMB", per: "12 months" },
  professional: { label: "Professional", per: "Per diet" },
};

export const planName = (p: Plan) => p.label || p.name;

export function usePremium() {
  return useApi<PremiumData>("/admin/premium");
}
