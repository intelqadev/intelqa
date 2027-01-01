"use client";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/form";
import { Banner, Tag } from "@/components/ui/kit";
import { Icon, Spinner } from "@/components/ui/icon";
import { GroupLabel, ListSkeleton, OkBox, SearchField, SoonRow, StepFrame, TickRow } from "./ui";
import type { Course, Faculty, School } from "./types";

type Nav = { step: number; of: number; onBack: () => void; onNext: () => void };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** B3 Your school, with B4 waitlist, B5 not found and B9 connection dropped. */
export function SchoolStep({
  nav,
  schools,
  loading,
  error,
  reload,
  value,
  onChange,
  onOtherPath,
}: {
  nav: Nav;
  schools: School[] | null;
  loading: boolean;
  error: ApiError | null;
  reload: () => void;
  value: School | null;
  onChange: (s: School) => void;
  onOtherPath: () => void;
}) {
  const [q, setQ] = useState("");
  const [requested, setRequested] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [listed, setListed] = useState<School | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [dropped, setDropped] = useState(false);
  const { data: waiting } = useApi<{ institutionIds: string[] }>("/me/waitlist");

  const term = q.trim().toLowerCase();
  const found = (schools ?? []).filter((s) => !term || s.name.toLowerCase().includes(term) || s.shortCode.toLowerCase().includes(term));
  const live = found.filter((s) => s.status === "live");
  const soon = found.filter((s) => s.status !== "live");
  const onList = (id: string) => listed?.id === id || !!waiting?.institutionIds.includes(id);

  async function join(s: School) {
    if (onList(s.id)) {
      setListed(s);
      setQ(s.name);
      return;
    }
    setJoining(s.id);
    setActionError(null);
    try {
      await api("/me/waitlist", { method: "POST", body: { institutionId: s.id } });
      setListed(s);
      setQ(s.name);
    } catch (e) {
      setActionError((e as ApiError).message);
    } finally {
      setJoining(null);
    }
  }

  async function request() {
    setRequesting(true);
    setActionError(null);
    try {
      await api("/catalog/institution-requests", { method: "POST", body: { name: q.trim() } });
      setRequested(q.trim());
    } catch (e) {
      setActionError((e as ApiError).message);
    } finally {
      setRequesting(false);
    }
  }

  // Check the next step's list loads before moving on, so a dropped connection shows here (B9)
  // with the school still picked, not as a broken next step.
  async function next() {
    if (!value) return;
    setChecking(true);
    try {
      await api(`/catalog/institutions/${value.id}/faculties`);
      setDropped(false);
      nav.onNext();
    } catch (e) {
      if ((e as ApiError).offline || (e as ApiError).status >= 500) setDropped(true);
      else nav.onNext();
    } finally {
      setChecking(false);
    }
  }

  const frame = { step: nav.step, of: nav.of, onBack: nav.onBack, title: "Your school" };

  // B9
  if (dropped && value) {
    return (
      <StepFrame {...frame} actions={<Button full loading={checking} working="Trying again" onClick={next}>Try again</Button>}>
        <div className="flex flex-col gap-5">
          <Banner icon="offline" title="No network">Your school is still picked. We will carry on when you are back online.</Banner>
          <Choice title={value.name} sub={`${plural(value.courses, "course")} live`} chosen />
        </div>
      </StepFrame>
    );
  }

  // B4
  if (listed && q === listed.name) {
    return (
      <StepFrame {...frame} actions={<Button full kind="secondary" onClick={onOtherPath}>Choose another path</Button>}>
        <div className="flex flex-col gap-5">
          <SearchField value={q} onChange={(v) => { setQ(v); setListed(null); }} placeholder="Search for your school" label="Search for your school" />
          <OkBox title="You are on the waitlist">
            We will email you when {listed.name} opens. You can practise JAMB or professional papers while you wait.
          </OkBox>
          <SoonRow title={listed.name} sub="Coming soon" right={<Tag tone="ok">On the list</Tag>} />
        </div>
      </StepFrame>
    );
  }

  const nothing = !!schools && !found.length && !!term;

  return (
    <StepFrame {...frame} actions={<Button full disabled={!value || nothing} loading={checking} onClick={next}>Continue</Button>}>
      <div className="flex flex-col gap-5">
        <SearchField value={q} onChange={(v) => { setQ(v); setActionError(null); }} placeholder="Search for your school" label="Search for your school" />
        {error && !schools && (
          <Banner tone="bad" icon="offline" title="We couldn't load the schools" action={<Button size="sm" kind="secondary" onClick={reload}>Retry</Button>}>
            Check your connection and try again.
          </Banner>
        )}
        {loading && !schools && <ListSkeleton rows={3} tall />}

        {/* B5 */}
        {nothing && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <strong className="text-[20px] font-bold">We are not there yet</strong>
              <p className="text-[17px] leading-snug text-ink3">Ask for your school. We open the ones with the most requests first.</p>
            </div>
            {requested === q.trim() ? (
              <OkBox title="Request sent">We will email you when {requested} opens.</OkBox>
            ) : (
              <Button full kind="secondary" loading={requesting} working="Sending" onClick={request}>Request this school</Button>
            )}
          </div>
        )}

        {live.length > 0 && (
          <div>
            <GroupLabel>Available now</GroupLabel>
            <div className="flex flex-col gap-3">
              {live.map((s) => (
                <Choice key={s.id} title={s.name} sub={`${plural(s.courses, "course")} live`} chosen={value?.id === s.id} onClick={() => onChange(s)} />
              ))}
            </div>
          </div>
        )}
        {soon.length > 0 && (
          <div>
            <GroupLabel>Coming soon</GroupLabel>
            <div className="flex flex-col">
              {soon.map((s) => (
                <SoonRow
                  key={s.id}
                  title={s.name}
                  sub={onList(s.id) ? "On the waitlist" : "Tap to join the waitlist"}
                  label={onList(s.id) ? `${s.name}: on the waitlist` : `Join the waitlist for ${s.name}`}
                  onClick={() => join(s)}
                  right={joining === s.id ? <Spinner size={20} /> : onList(s.id) ? <Tag tone="ok">On the list</Tag> : <Icon name="chevR" size={22} className="text-ink3" />}
                />
              ))}
            </div>
          </div>
        )}
        {actionError && <Banner tone="bad" icon="report">{actionError}</Banner>}
      </div>
    </StepFrame>
  );
}

/** B6 Faculty and department: faculties fold open to show their departments. */
export function DeptStep({ nav, schoolId, value, onChange }: { nav: Nav; schoolId: string; value: { id: string; name: string } | null; onChange: (d: { id: string; name: string }) => void }) {
  const { data, error, loading, reload } = useApi<{ faculties: Faculty[] }>(`/catalog/institutions/${schoolId}/faculties`);
  const [openPick, setOpen] = useState<string | null | undefined>(undefined);
  const open = openPick !== undefined ? openPick : (data?.faculties.find((f) => f.departments.some((d) => d.id === value?.id))?.id ?? null);

  return (
    <StepFrame step={nav.step} of={nav.of} onBack={nav.onBack} title="Faculty and department" actions={<Button full disabled={!value} onClick={nav.onNext}>Continue</Button>}>
      {error && !data && (
        <Banner tone="bad" icon="offline" title="We couldn't load the departments" action={<Button size="sm" kind="secondary" onClick={reload}>Retry</Button>}>
          Your school is still picked. Check your connection and try again.
        </Banner>
      )}
      {loading && !data && <ListSkeleton rows={5} />}
      {data && !data.faculties.length && (
        <Banner icon="info" title="No departments yet">We are still adding this school&apos;s departments. Check back soon, or pick another path.</Banner>
      )}
      {data && (
        <div className="flex flex-col">
          {data.faculties.map((f) => {
            const expanded = open === f.id;
            return (
              <div key={f.id} className="border-b border-line last:border-0">
                <button type="button" onClick={() => setOpen(expanded ? null : f.id)} aria-expanded={expanded} className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none">
                  <span className="flex flex-1 flex-col gap-0.5">
                    <strong className="text-[18px] font-bold">{f.name}</strong>
                    <span className="text-[15px] text-ink3">{plural(f.departments.length, "department")}</span>
                  </span>
                  <Icon name={expanded ? "chevU" : "chevD"} size={22} className="text-ink2" />
                </button>
                {expanded && (
                  <div className="flex flex-col gap-3 pb-4" role="radiogroup" aria-label={f.name}>
                    {f.departments.map((d) => {
                      const on = value?.id === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => onChange(d)}
                          className={`flex min-h-[60px] items-center justify-between rounded-[18px] px-5 text-left text-[17px] font-bold transition-colors duration-[120ms] focus-visible:ring-2 focus-visible:ring-ink focus-visible:outline-none ${
                            on ? "bg-sky text-navy" : "border-[1.5px] border-line bg-surface text-ink hover:bg-raised"
                          }`}
                        >
                          {d.name}
                          {on && <Icon name="check" size={22} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </StepFrame>
  );
}

const LEVELS = [100, 200, 300, 400, 500, 600];

/** B7 What level are you in? Levels with no live courses yet say "Coming soon" but can still be picked. */
export function LevelStep({ nav, schoolId, deptId, value, onChange }: { nav: Nav; schoolId: string; deptId: string; value: number | null; onChange: (n: number) => void }) {
  const [counts, setCounts] = useState<Record<number, number | null>>({});
  useEffect(() => {
    let off = false;
    for (const n of LEVELS) {
      api<{ courses: Course[] }>(`/catalog/courses?institutionId=${schoolId}&departmentId=${deptId}&level=${n}`)
        .then((r) => !off && setCounts((c) => ({ ...c, [n]: r.courses.filter((x) => x.status === "live" && (x.papers > 0 || x.quizzes > 0)).length })))
        .catch(() => !off && setCounts((c) => ({ ...c, [n]: null })));
    }
    return () => {
      off = true;
    };
  }, [schoolId, deptId]);

  return (
    <StepFrame step={nav.step} of={nav.of} onBack={nav.onBack} title="What level are you in?" actions={<Button full disabled={!value} onClick={nav.onNext}>Continue</Button>}>
      <div className="flex flex-col gap-3">
        {LEVELS.map((n) => {
          const c = counts[n];
          const soon = c === 0;
          return (
            <Choice
              key={n}
              title={`${n} level`}
              sub={c === undefined ? "\u00a0" : c === null ? undefined : soon ? "Coming soon" : `${plural(c, "course")} live`}
              chosen={value === n}
              soon={soon && value !== n}
              onClick={() => onChange(n)}
            />
          );
        })}
      </div>
    </StepFrame>
  );
}

/** B8 This semester's courses: the department's courses start ticked. */
export function CoursesStep({
  nav,
  schoolId,
  dept,
  level,
  value,
  onChange,
}: {
  nav: Nav;
  schoolId: string;
  dept: { id: string; name: string };
  level: number;
  value: Set<string> | null;
  onChange: (s: Set<string>) => void;
}) {
  const { data, error, loading, reload } = useApi<{ courses: Course[] }>(`/catalog/courses?institutionId=${schoolId}&departmentId=${dept.id}&level=${level}`);
  const sorted = useMemo(() => [...(data?.courses ?? [])].sort((a, b) => Number(b.suggested) - Number(a.suggested) || a.code.localeCompare(b.code)), [data]);
  const picked = value ?? new Set(sorted.filter((c) => c.suggested).map((c) => c.id));
  const n = picked.size;

  return (
    <StepFrame
      step={nav.step}
      of={nav.of}
      onBack={nav.onBack}
      title="This semester's courses"
      sub={`We ticked the ones ${dept.name} takes.`}
      actions={<Button full disabled={!n} onClick={() => { onChange(picked); nav.onNext(); }}>{n ? `Continue with ${plural(n, "course")}` : "Pick at least one course"}</Button>}
    >
      {error && !data && (
        <Banner tone="bad" icon="offline" title="We couldn't load the courses" action={<Button size="sm" kind="secondary" onClick={reload}>Retry</Button>}>
          Your picks so far are kept. Check your connection and try again.
        </Banner>
      )}
      {loading && !data && <ListSkeleton rows={5} />}
      {data && !sorted.length && <Banner icon="info" title="No courses yet">We haven&apos;t added {level} level courses for this school yet. Go back and check your level.</Banner>}
      <div className="flex flex-col">
        {sorted.map((c) => {
          const has = c.quizzes > 0 ? `${c.quizzes} ${c.quizzes === 1 ? "quiz" : "quizzes"}` : c.papers > 0 ? plural(c.papers, "paper") : null;
          return (
            <TickRow
              key={c.id}
              title={c.code}
              sub={has ? `${c.title} · ${has}` : c.title}
              on={picked.has(c.id)}
              onChange={(on) => {
                const s = new Set(picked);
                if (on) s.add(c.id);
                else s.delete(c.id);
                onChange(s);
              }}
              tile={c.code}
              tag={has ? undefined : "Soon"}
            />
          );
        })}
      </div>
    </StepFrame>
  );
}
