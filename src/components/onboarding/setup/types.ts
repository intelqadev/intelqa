export type Path = "university" | "jamb" | "professional";

export type School = { id: string; name: string; shortCode: string; status: string; courses: number };
export type Subject = { id: string; code: string; title: string; compulsory: boolean; papers: number };
export type Body = { id: string; name: string; shortCode: string; status: string; waitlisted?: boolean };
export type BodyDetail = {
  id: string;
  name: string;
  shortCode: string;
  stages: { name: string; papers: { id: string; code: string; title: string; papers: number }[] }[];
  diets: { id: string; name: string; startsOn: string; endsOn: string; weeksAway: number }[];
};
export type Faculty = { id: string; name: string; departments: { id: string; name: string }[] };
export type Course = { id: string; code: string; title: string; status: string; papers: number; quizzes: number; suggested: boolean };

/** GET /api/catalog/paths, as sent (school `courses` may be a count or a list). */
export type PathsRaw = {
  university: { schools: (Omit<School, "courses"> & { courses: number | unknown[]; liveCourses?: number })[] };
  jamb: { id: string; subjects: Subject[] } | null;
  professional: { bodies: Body[] };
};

export type Paths = { university: { schools: School[] }; jamb: { id: string; subjects: Subject[] } | null; professional: { bodies: Body[] } };

export function normalisePaths(p: PathsRaw): Paths {
  return {
    university: {
      schools: (p.university?.schools ?? []).map((s) => ({
        ...s,
        courses: typeof s.courses === "number" ? s.courses : Array.isArray(s.courses) ? s.courses.length : (s.liveCourses ?? 0),
      })),
    },
    jamb: p.jamb ?? null,
    professional: { bodies: p.professional?.bodies ?? [] },
  };
}

/** Everything picked so far. Kept in one object so going back never loses a pick. */
export type Picks = {
  path: Path | null;
  school: School | null;
  dept: { id: string; name: string } | null;
  level: number | null;
  courseIds: Set<string> | null;
  subjectIds: Set<string>;
  /** UTME year, or "unsure". */
  utme: number | "unsure" | null;
  body: Body | null;
  stage: string | null;
  paperIds: Set<string> | null;
  /** Diet id, or "unsure". */
  diet: string | null;
  share: boolean | null;
  first: string;
  last: string;
};

export const PATH_LABEL: Record<Path, string> = { university: "University exams", jamb: "JAMB (UTME)", professional: "Professional exams" };
