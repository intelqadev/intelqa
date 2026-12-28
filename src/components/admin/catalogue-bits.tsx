"use client";
import { useApi } from "@/lib/use-api";

/** Shapes shared by the catalogue, Premium and admin pages. */
export type Dept = { id: string; name: string };
export type Faculty = { id: string; name: string; departments: Dept[] };
export type Course = {
  id: string;
  code: string;
  title: string;
  level: number;
  semester: number;
  optionCount: number;
  negativeMark: number;
  status: string;
  questions: number;
  papers: number;
  students: number;
  departmentIds: string[];
  /** Newer columns; may be missing. */
  stage?: string | null;
  compulsory?: boolean;
  questionCount?: number | null;
  timeLimitMin?: number | null;
};
export type Inst = {
  id: string;
  name: string;
  shortCode: string;
  status: string;
  faculties: Faculty[];
  courses: Course[];
  /** university | jamb | professional; older servers leave it out (university). */
  kind?: "university" | "jamb" | "professional";
  waitlist?: number;
  requested?: boolean;
};
export type Topic = { id: string; name: string; position: number; questions?: number };

export type BodyPaper = { id: string; code: string; title: string; papers?: number; status?: string };
export type Diet = { id: string; name: string; startsOn: string; endsOn: string };
export type Body = {
  id: string;
  name: string;
  shortCode: string;
  status: string;
  stages: { name: string; papers: BodyPaper[] }[];
  diets: Diet[];
  waitlist: number;
};

export function useCatalogue() {
  return useApi<{ institutions: Inst[]; requests?: { name: string; count: number }[] }>("/admin/catalogue");
}

/** Exam bodies with their stages, papers and diets (contract: GET /admin/catalogue/bodies). */
export function useBodies() {
  return useApi<{ bodies: Body[] }>("/admin/catalogue/bodies");
}

export const kindOf = (i: Inst) => i.kind ?? (i.shortCode === "JAMB" ? "jamb" : "university");

export const FORMAT = (c: Pick<Course, "optionCount" | "negativeMark">) => `${c.optionCount === 5 ? "A to E" : "A to D"}${c.negativeMark ? `, −${c.negativeMark}` : ""}`;
