"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { takeNext } from "@/lib/next-url";
import { clearReferral, getReferral, rememberPartner, type PublicPartner } from "@/lib/referral";
import { useApi } from "@/lib/use-api";
import { Splash } from "@/components/gate";
import { CoursesStep, DeptStep, LevelStep, SchoolStep } from "@/components/onboarding/setup/university";
import { BodyStep, DietStep, PapersStep, StageStep, SubjectsStep, UtmeStep, useBody, utmeDate } from "@/components/onboarding/setup/exams";
import { NameStep, PartnerCodeStep, PathStep, ShareStep } from "@/components/onboarding/setup/finish";
import { normalisePaths, type Path, type PathsRaw, type Picks, type School } from "@/components/onboarding/setup/types";
import type { Me } from "@/lib/types";

/** Fields the new /me carries (contract); older profiles don't have them yet. */
type MeNext = Me & { partner?: { kind: "centre" | "ambassador"; name: string; shareScores: boolean | null } | null };

type Key = "path" | "school" | "dept" | "level" | "courses" | "subjects" | "utme" | "body" | "stage" | "papers" | "diet" | "share" | "name";

const FLOW: Record<Path, Key[]> = {
  university: ["path", "school", "dept", "level", "courses", "name"],
  jamb: ["path", "subjects", "utme", "name"],
  professional: ["path", "body", "stage", "papers", "diet", "name"],
};

/** B1–B20: one setup flow for all three paths, then the partner code for students with no partner. */
export default function SetupPage() {
  return (
    <Suspense fallback={<Splash />}>
      <Setup />
    </Suspense>
  );
}

function Setup() {
  const { status, me } = useAuth();
  const router = useRouter();
  // Settings › What I'm preparing for sends /setup?change=1&step=…: the same flow for someone already set up.
  const params = useSearchParams();
  const change = params.get("change") === "1";
  // Once this visit finishes setup, the partner-code screen may still follow; don't bounce to Home.
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (status === "signedOut") router.replace("/welcome");
    else if (me?.onboarded && !finished && !change) router.replace("/home");
  }, [status, me, router, finished, change]);
  if (finished) return <PartnerCodeStep onDone={() => router.replace(takeNext("/home"))} />;
  if (status !== "signedIn" || !me || (me.onboarded && !change)) return <Splash />;
  return <SetupFlow me={me as MeNext} onFinished={setFinished} change={change ? (params.get("step") ?? "path") : null} />;
}

function SetupFlow({ me, onFinished, change }: { me: MeNext; onFinished: (askForCode: boolean) => void; change: string | null }) {
  const { refresh } = useAuth();
  const router = useRouter();
  const [picks, setPicks] = useState<Picks>(() => ({
    path: change ? (((me as { path?: Path | null }).path ?? null) as Path | null) : null,
    school: null,
    dept: null,
    level: null,
    courseIds: null,
    subjectIds: new Set(),
    utme: null,
    body: null,
    stage: null,
    paperIds: null,
    diet: null,
    share: null,
    first: me.firstName ?? "",
    last: me.surname ?? "",
  }));
  const set = <K extends keyof Picks>(k: K, v: Picks[K]) => setPicks((p) => ({ ...p, [k]: v }));
  // In change mode, start on the step asked for, or the first one after the path when that needs earlier picks.
  const [at, setAt] = useState(change && change !== "path" ? 1 : 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  // The partner link this phone opened (A3/A4), looked up again in case it changed.
  const [partner, setPartner] = useState<PublicPartner | null>(null);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [pickedBy, setPickedBy] = useState<PublicPartner | null>(null);
  const prepicked = useRef(false);
  useEffect(() => {
    const ref = getReferral();
    if (!ref) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading localStorage after mount
    setRefCode(ref.code);
    const use = (p: PublicPartner) => {
      if (!p.live || p.paused) return;
      setPartner(p);
      if (p.path && !prepicked.current) {
        prepicked.current = true;
        setPicks((x) => (x.path ? x : { ...x, path: p.path }));
        setPickedBy(p);
      }
    };
    if (ref.info) use(ref.info);
    api<PublicPartner>(`/public/partner/${encodeURIComponent(ref.code)}`)
      .then((p) => {
        rememberPartner(p);
        use(p);
      })
      .catch((e: ApiError) => {
        if (e.status === 404) {
          clearReferral();
          setRefCode(null);
          setPartner(null);
        }
      });
  }, []);

  const centre = partner?.kind === "centre" ? partner.name : me.partner?.kind === "centre" && me.partner.shareScores == null ? me.partner.name : null;
  const flow = useMemo(() => {
    const f = [...FLOW[picks.path ?? "university"]];
    // Changing path keeps the name and the centre's answer; those steps are for first setup only.
    if (change) return f.filter((k) => k !== "name");
    if (centre) f.splice(f.length - 1, 0, "share");
    return f;
  }, [picks.path, centre, change]);
  const key = flow[Math.min(at, flow.length - 1)];
  const nav = {
    step: Math.min(at, flow.length - 1) + 1,
    of: flow.length,
    onBack: at > 0 ? () => setAt((i) => i - 1) : undefined,
    onNext: () => (change && at >= flow.length - 1 ? void saveChange() : setAt((i) => Math.min(i + 1, flow.length - 1))),
  };
  const navB = { ...nav, onBack: nav.onBack ?? (() => {}) };

  // Catalogue for all three paths. Before the new endpoint exists, schools come from the old list.
  const paths = useApi<PathsRaw>("/catalog/paths");
  const noPaths = paths.error?.status === 404;
  const oldSchools = useApi<{ institutions: { id: string; name: string; shortCode: string; status: string; liveCourses: number; kind?: string }[] }>(noPaths ? "/catalog/institutions" : null);
  const catalog = useMemo(() => (paths.data && !noPaths ? normalisePaths(paths.data) : null), [paths.data, noPaths]);
  const schools: School[] | null = catalog
    ? catalog.university.schools
    : oldSchools.data
      ? oldSchools.data.institutions.filter((i) => !i.kind || i.kind === "university").map((i) => ({ id: i.id, name: i.name, shortCode: i.shortCode, status: i.status, courses: i.liveCourses }))
      : null;
  const catalogError = noPaths ? oldSchools.error : paths.error;
  const reloadCatalog = noPaths ? oldSchools.reload : paths.reload;
  const pathMissing = noPaths ? new ApiError(404, "Not open yet") : paths.error;

  const body = useBody(picks.path === "professional" ? (picks.body?.id ?? null) : null);

  /** Change mode: save the new path without touching the name or partner, then back to the summary. */
  async function saveChange() {
    const path = picks.path ?? "university";
    const jambSubjects = catalog?.jamb?.subjects ?? [];
    const payload =
      path === "university"
        ? { path, institutionId: picks.school?.id, departmentId: picks.dept?.id, level: picks.level, courseIds: [...(picks.courseIds ?? [])] }
        : path === "jamb"
          ? { path, subjectIds: [...jambSubjects.filter((s) => s.compulsory).map((s) => s.id), ...picks.subjectIds], examDate: typeof picks.utme === "number" ? utmeDate(picks.utme) : null }
          : { path, institutionId: picks.body?.id, stage: picks.stage, courseIds: [...(picks.paperIds ?? [])], dietId: picks.diet === "unsure" ? null : picks.diet };
    setBusy(true);
    try {
      await api("/me/path", { method: "POST", body: payload });
      await refresh();
      router.replace("/me/preparing");
    } catch (e) {
      const err = e as ApiError;
      setError(err.offline ? "No network. Your choices are kept; try again when you are back online." : err.message);
      setBusy(false);
    }
  }

  async function finish() {
    const path = picks.path ?? "university";
    setBusy(true);
    setError(null);
    setNameError(null);
    const names = { firstName: picks.first.trim(), surname: picks.last.trim() };
    const extra = { ...(refCode ? { partnerCode: refCode } : {}), ...(picks.share != null ? { shareScores: picks.share } : {}) };
    const jambSubjects = catalog?.jamb?.subjects ?? [];
    const payload =
      path === "university"
        ? { path, institutionId: picks.school?.id, departmentId: picks.dept?.id, level: picks.level, courseIds: [...(picks.courseIds ?? [])], ...names, ...extra }
        : path === "jamb"
          ? {
              path,
              subjectIds: [...jambSubjects.filter((s) => s.compulsory).map((s) => s.id), ...picks.subjectIds],
              examDate: typeof picks.utme === "number" ? utmeDate(picks.utme) : null,
              ...names,
              ...extra,
            }
          : { path, institutionId: picks.body?.id, stage: picks.stage, courseIds: [...(picks.paperIds ?? [])], dietId: picks.diet === "unsure" ? null : picks.diet, ...names, ...extra };
    try {
      let done: MeNext;
      try {
        done = await api<MeNext>("/me/setup", { method: "POST", body: payload });
      } catch (e) {
        // Today's server only knows university setup, one PATCH at a time.
        if ((e as ApiError).status !== 404) throw e;
        if (path !== "university") throw new ApiError(404, "JAMB and professional exams open very soon. Pick University exams for now, or try again later.");
        done = await api<MeNext>("/me/profile", {
          method: "PATCH",
          body: { institutionId: picks.school?.id, departmentId: picks.dept?.id, level: picks.level ?? 100, courseIds: [...(picks.courseIds ?? [])], ...names },
        });
      }
      if (refCode) clearReferral();
      // Students with no partner get one chance to type a code; the rest go straight in.
      const hasPartner = !!done.partner || (!!refCode && !!partner);
      if (!hasPartner) onFinished(true);
      await refresh();
      if (hasPartner) router.replace(takeNext("/home"));
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 422 && /name|letters|nickname/i.test(err.message)) setNameError(err.message);
      else setError(err.offline ? "No network. Your answers are kept; try again when you are back online." : err.message);
      setBusy(false);
    }
  }

  switch (key) {
    case "path":
      return (
        <PathStep
          nav={nav}
          value={picks.path}
          pickedBy={pickedBy && picks.path === pickedBy.path ? pickedBy : null}
          onChange={(p) => {
            if (p !== picks.path) setPicks((x) => ({ ...x, path: p, share: null }));
          }}
        />
      );
    case "school":
      return (
        <SchoolStep
          nav={navB}
          schools={schools}
          loading={paths.loading || oldSchools.loading}
          error={catalogError}
          reload={reloadCatalog}
          value={picks.school}
          onChange={(s) => setPicks((x) => (x.school?.id === s.id ? x : { ...x, school: s, dept: null, level: null, courseIds: null }))}
          onOtherPath={() => setAt(0)}
        />
      );
    case "dept":
      return picks.school ? (
        <DeptStep nav={navB} schoolId={picks.school.id} value={picks.dept} onChange={(d) => setPicks((x) => (x.dept?.id === d.id ? x : { ...x, dept: d, courseIds: null }))} />
      ) : null;
    case "level":
      return picks.school && picks.dept ? (
        <LevelStep nav={navB} schoolId={picks.school.id} deptId={picks.dept.id} value={picks.level} onChange={(n) => setPicks((x) => (x.level === n ? x : { ...x, level: n, courseIds: null }))} />
      ) : null;
    case "courses":
      return picks.school && picks.dept ? (
        <CoursesStep nav={navB} schoolId={picks.school.id} dept={picks.dept} level={picks.level ?? 100} value={picks.courseIds} onChange={(s) => set("courseIds", s)} />
      ) : null;
    case "subjects":
      return (
        <SubjectsStep
          nav={navB}
          subjects={catalog?.jamb?.subjects ?? null}
          error={catalog && !catalog.jamb ? new ApiError(404, "Not open yet") : pathMissing}
          reload={reloadCatalog}
          value={picks.subjectIds}
          onChange={(s) => set("subjectIds", s)}
        />
      );
    case "utme":
      return <UtmeStep nav={navB} value={picks.utme} onChange={(v) => set("utme", v)} />;
    case "body":
      return (
        <BodyStep
          nav={navB}
          bodies={catalog?.professional.bodies ?? null}
          error={pathMissing}
          reload={reloadCatalog}
          value={picks.body}
          onChange={(b) => setPicks((x) => (x.body?.id === b.id ? x : { ...x, body: b, stage: null, paperIds: null, diet: null }))}
        />
      );
    case "stage":
      return <StageStep nav={navB} body={body} value={picks.stage} onChange={(s) => setPicks((x) => (x.stage === s ? x : { ...x, stage: s, paperIds: null }))} />;
    case "papers":
      return picks.stage ? <PapersStep nav={navB} body={body} stage={picks.stage} value={picks.paperIds} onChange={(s) => set("paperIds", s)} /> : null;
    case "diet":
      return <DietStep nav={navB} body={body} value={picks.diet} onChange={(v) => set("diet", v)} />;
    case "share":
      return (
        <ShareStep
          nav={navB}
          centre={centre ?? "your centre"}
          onAnswer={(share) => {
            set("share", share);
            nav.onNext();
          }}
        />
      );
    case "name":
      return (
        <NameStep
          nav={navB}
          first={picks.first}
          last={picks.last}
          setFirst={(v) => { set("first", v); setNameError(null); }}
          setLast={(v) => { set("last", v); setNameError(null); }}
          busy={busy}
          error={error}
          nameError={nameError}
          onFinish={finish}
        />
      );
  }
}
