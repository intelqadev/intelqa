"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Button } from "@/components/ui/button";
import { Choice } from "@/components/ui/form";
import { Banner, Tag } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { GroupLabel, ListSkeleton, SoonRow, StepFrame, TickRow } from "./ui";
import type { Body, BodyDetail, Subject } from "./types";

type Nav = { step: number; of: number; onBack: () => void; onNext: () => void };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The UTME sitting a student starting now would write: this year's until May, then next year's. */
export function nextUtmeYear(now = new Date()) {
  return now.getMonth() < 4 ? now.getFullYear() : now.getFullYear() + 1;
}

/*
 * JAMB doesn't publish the exact UTME day until the slip comes out, so a picked year is saved as
 * the usual mid-April start. Home counts down to it; the student can set the real day in Settings.
 */
export const utmeDate = (year: number) => `${year}-04-15`;

/* ---------------------------------- JAMB ---------------------------------- */

/** B10 Pick your subjects: Use of English is locked in; three more. */
export function SubjectsStep({
  nav,
  subjects,
  error,
  reload,
  value,
  onChange,
}: {
  nav: Nav;
  subjects: Subject[] | null;
  error: ApiError | null;
  reload: () => void;
  value: Set<string>;
  onChange: (s: Set<string>) => void;
}) {
  const compulsory = subjects?.filter((s) => s.compulsory) ?? [];
  const optional = subjects?.filter((s) => !s.compulsory) ?? [];
  const chosen = optional.filter((s) => value.has(s.id)).length;
  const total = compulsory.length + chosen;
  const full = chosen >= 3;

  return (
    <StepFrame
      step={nav.step}
      of={nav.of}
      onBack={nav.onBack}
      title="Pick your subjects"
      sub="English is in for everyone. Choose three more."
      actions={<Button full disabled={chosen !== 3} onClick={nav.onNext}>{chosen === 3 ? `Continue with ${total} subjects` : `Pick ${3 - chosen} more`}</Button>}
    >
      {error && !subjects && (
        error.status === 404 ? (
          <Banner icon="info" title="JAMB practice opens soon">Pick another path for now, or check back in a few days.</Banner>
        ) : (
          <Banner tone="bad" icon="offline" title="We couldn't load the subjects" action={<Button size="sm" kind="secondary" onClick={reload}>Retry</Button>}>
            Check your connection and try again.
          </Banner>
        )
      )}
      {!subjects && !error && <ListSkeleton rows={6} />}
      <div className="flex flex-col">
        {compulsory.map((s) => (
          <TickRow key={s.id} title={s.title} sub="Compulsory" on locked />
        ))}
        {optional.map((s) => {
          const on = value.has(s.id);
          return (
            <TickRow
              key={s.id}
              title={s.title}
              on={on}
              disabled={full && !on}
              onChange={(v) => {
                const next = new Set(value);
                if (v) next.add(s.id);
                else next.delete(s.id);
                onChange(next);
              }}
            />
          );
        })}
      </div>
      {full && <p className="pt-3 text-[15px] text-ink3">That&apos;s three. Untick one to swap it.</p>}
    </StepFrame>
  );
}

/** B11 When is your exam? */
export function UtmeStep({ nav, value, onChange }: { nav: Nav; value: number | "unsure" | null; onChange: (v: number | "unsure") => void }) {
  const y = nextUtmeYear();
  return (
    <StepFrame step={nav.step} of={nav.of} onBack={nav.onBack} title="When is your exam?" sub="We count down to it on Home." actions={<Button full disabled={value == null} onClick={nav.onNext}>Continue</Button>}>
      <div className="flex flex-col gap-3">
        {[y, y + 1].map((year) => (
          <Choice key={year} title={`UTME ${year}`} sub={value === year ? "Add your exact day when JAMB sends it" : undefined} chosen={value === year} onClick={() => onChange(year)} />
        ))}
        <Choice title="Not sure yet" chosen={value === "unsure"} onClick={() => onChange("unsure")} />
      </div>
    </StepFrame>
  );
}

/* ------------------------------ Professional ------------------------------ */

/** B12 Which exam body? Bodies that aren't open yet take a "Notify me". */
export function BodyStep({
  nav,
  bodies,
  error,
  reload,
  value,
  onChange,
}: {
  nav: Nav;
  bodies: Body[] | null;
  error: ApiError | null;
  reload: () => void;
  value: Body | null;
  onChange: (b: Body) => void;
}) {
  const [listed, setListed] = useState<Set<string>>(() => new Set());
  const [joining, setJoining] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const live = bodies?.filter((b) => b.status === "live") ?? [];
  const soon = bodies?.filter((b) => b.status !== "live") ?? [];

  async function notify(b: Body) {
    setJoining(b.id);
    setJoinError(null);
    try {
      await api("/me/waitlist", { method: "POST", body: { institutionId: b.id } });
      setListed((s) => new Set(s).add(b.id));
    } catch (e) {
      setJoinError((e as ApiError).message);
    } finally {
      setJoining(null);
    }
  }

  return (
    <StepFrame step={nav.step} of={nav.of} onBack={nav.onBack} title="Which exam body?" actions={<Button full disabled={!value} onClick={nav.onNext}>Continue</Button>}>
      {error && !bodies && (
        error.status === 404 ? (
          <Banner icon="info" title="Professional exams open soon">Pick another path for now, or check back in a few days.</Banner>
        ) : (
          <Banner tone="bad" icon="offline" title="We couldn't load the exam bodies" action={<Button size="sm" kind="secondary" onClick={reload}>Retry</Button>}>
            Check your connection and try again.
          </Banner>
        )
      )}
      {!bodies && !error && <ListSkeleton rows={2} tall />}
      <div className="flex flex-col gap-6">
        {live.length > 0 && (
          <div className="flex flex-col gap-3">
            {live.map((b) => (
              <Choice key={b.id} title={b.shortCode} sub={b.name} chosen={value?.id === b.id} onClick={() => onChange(b)} />
            ))}
          </div>
        )}
        {soon.length > 0 && (
          <div>
            <GroupLabel>Coming soon</GroupLabel>
            {soon.map((b) => {
              const on = b.waitlisted || listed.has(b.id);
              return (
                <SoonRow
                  key={b.id}
                  title={b.shortCode}
                  sub={b.name}
                  right={
                    on ? (
                      <Tag tone="ok">On the list</Tag>
                    ) : (
                      <Button kind="secondary" size="md" loading={joining === b.id} onClick={() => notify(b)}>Notify me</Button>
                    )
                  }
                />
              );
            })}
          </div>
        )}
        {joinError && <Banner tone="bad" icon="report">{joinError}</Banner>}
      </div>
    </StepFrame>
  );
}

/** Loads one exam body's levels, papers and diets (shared by B13–B15). */
export function useBody(id: string | null) {
  return useApi<BodyDetail>(id ? `/catalog/bodies/${id}` : null);
}

function BodyError({ reload }: { reload: () => void }) {
  return (
    <Banner tone="bad" icon="offline" title="We couldn't load this exam body" action={<Button size="sm" kind="secondary" onClick={reload}>Retry</Button>}>
      Your picks so far are kept. Check your connection and try again.
    </Banner>
  );
}

/** B13 Which level? */
export function StageStep({ nav, body, value, onChange }: { nav: Nav; body: ReturnType<typeof useBody>; value: string | null; onChange: (s: string) => void }) {
  const { data, error, reload } = body;
  return (
    <StepFrame step={nav.step} of={nav.of} onBack={nav.onBack} title="Which level?" sub="Writing papers from two levels? Pick the lower one." actions={<Button full disabled={!value} onClick={nav.onNext}>Continue</Button>}>
      {error && !data && <BodyError reload={reload} />}
      {!data && !error && <ListSkeleton rows={3} tall />}
      <div className="flex flex-col gap-3">
        {data?.stages.map((s) => (
          <Choice key={s.name} title={s.name} sub={plural(s.papers.length, "paper")} chosen={value === s.name} onClick={() => onChange(s.name)} />
        ))}
      </div>
    </StepFrame>
  );
}

/** B14 Which papers? The level's papers start ticked; untick the ones already passed. */
export function PapersStep({ nav, body, stage, value, onChange }: { nav: Nav; body: ReturnType<typeof useBody>; stage: string; value: Set<string> | null; onChange: (s: Set<string>) => void }) {
  const { data, error, reload } = body;
  const [more, setMore] = useState(false);
  const own = data?.stages.find((s) => s.name === stage)?.papers ?? [];
  const others = data?.stages.filter((s) => s.name !== stage) ?? [];
  const picked = value ?? new Set(own.map((p) => p.id));
  const n = picked.size;
  const toggle = (id: string, on: boolean) => {
    const s = new Set(picked);
    if (on) s.add(id);
    else s.delete(id);
    onChange(s);
  };
  // Papers from other levels that are already ticked stay on show after going back.
  const showOthers = more || others.some((s) => s.papers.some((p) => picked.has(p.id)));
  const short = data?.shortCode ?? "";

  return (
    <StepFrame
      step={nav.step}
      of={nav.of}
      onBack={nav.onBack}
      title="Which papers?"
      sub="Untick any you have passed."
      actions={<Button full disabled={!n} onClick={() => { onChange(picked); nav.onNext(); }}>{n ? `Continue with ${plural(n, "paper")}` : "Pick at least one paper"}</Button>}
    >
      {error && !data && <BodyError reload={reload} />}
      {!data && !error && <ListSkeleton rows={4} />}
      <div className="flex flex-col">
        {own.map((p) => (
          <TickRow key={p.id} title={p.title} sub={picked.has(p.id) ? `${short} ${stage}` : "Passed"} on={picked.has(p.id)} onChange={(on) => toggle(p.id, on)} />
        ))}
      </div>
      {data && others.length > 0 && !showOthers && (
        <button type="button" onClick={() => setMore(true)} className="mt-4 flex min-h-12 items-center justify-center gap-3 rounded-[14px] text-[17px] font-bold text-ink hover:bg-raised focus-visible:ring-2 focus-visible:ring-ink">
          <Icon name="plus" size={22} />
          Add a paper from another level
        </button>
      )}
      {showOthers &&
        others.map((s) => (
          <div key={s.name} className="pt-5">
            <GroupLabel>{`${short} ${s.name}`}</GroupLabel>
            {s.papers.map((p) => (
              <TickRow key={p.id} title={p.title} sub={`${short} ${s.name}`} on={picked.has(p.id)} onChange={(on) => toggle(p.id, on)} />
            ))}
          </div>
        ))}
    </StepFrame>
  );
}

/** B15 When are you writing? */
export function DietStep({ nav, body, value, onChange }: { nav: Nav; body: ReturnType<typeof useBody>; value: string | null; onChange: (v: string) => void }) {
  const { data, error, reload } = body;
  return (
    <StepFrame step={nav.step} of={nav.of} onBack={nav.onBack} title="When are you writing?" actions={<Button full disabled={!value} onClick={nav.onNext}>Continue</Button>}>
      {error && !data && <BodyError reload={reload} />}
      {!data && !error && <ListSkeleton rows={3} tall />}
      <div className="flex flex-col gap-3">
        {data?.diets.map((d) => (
          <Choice key={d.id} title={d.name.replace(/\s+diet$/i, "")} sub={d.weeksAway > 0 ? `${plural(d.weeksAway, "week")} away` : "This month"} chosen={value === d.id} onClick={() => onChange(d.id)} />
        ))}
        {data && <Choice title="Not sure yet" sub="Premium will last 6 months" chosen={value === "unsure"} onClick={() => onChange("unsure")} />}
      </div>
    </StepFrame>
  );
}
