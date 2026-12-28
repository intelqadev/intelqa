"use client";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { Icon } from "@/components/ui/icon";
import { ButtonLink } from "@/components/ui/button";
import { useCentre } from "@/components/partner/centre";
import { EmptyCard, Initials, MiniStat, Panel, Stat, TopicBar } from "@/components/partner/bits";
import { greeting, naira } from "@/components/partner/util";
import type { Overview } from "@/components/partner/types";

const ini = (s: string) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** T10 Overview (desktop) and T22 (phone): what to teach next, who needs a nudge, the numbers. */
export default function CentreOverview() {
  const { overview: o, owner } = useCentre();
  const { me } = useAuth();
  const first = me?.firstName ?? me?.displayName?.split(" ")[0] ?? "";
  const cycle = o.partner.cycleWord ?? "diet";
  const c = o.counts;

  const head = (
    <div className="flex items-start gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h1 className="font-display text-[36px] leading-[1.08] font-extrabold tracking-[-0.02em] lg:text-[26px]">
          {greeting()}
          {first ? `, ${first}` : ""}
        </h1>
        {o.subtitle && <p className="text-[15px] text-ink2 lg:text-[13px]">{o.subtitle}</p>}
      </div>
      {owner && (
        <ButtonLink href="/centre/share" icon="share" size="md" className="hidden lg:inline-flex">
          Share link
        </ButtonLink>
      )}
    </div>
  );

  if (c.signedUp === 0) {
    return (
      <>
        {head}
        <EmptyCard glyph="profile" title="No students yet" action={owner ? <ButtonLink href="/centre/share" size="md">Share your link</ButtonLink> : undefined}>
          Share your link in class or put the poster on the wall. Students appear here as soon as they sign up.
        </EmptyCard>
      </>
    );
  }

  return (
    <>
      {head}

      {/* Desktop numbers */}
      <div className={`hidden gap-3 lg:grid ${owner ? "grid-cols-4" : "grid-cols-3"}`}>
        <Stat label="Signed up" value={c.signedUp} />
        <Stat label={`Paying this ${cycle}`} value={c.paying} />
        {owner && <Stat label={`Earned this ${cycle}`} value={naira(c.earnedThisCycle)} />}
        <Stat label="Need attention" value={c.needAttention} note={c.needAttention ? "Falling or quiet" : undefined} bad />
      </div>

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5">
          {o.focus && <Focus focus={o.focus} />}

          {/* Phone numbers sit under the focus card (T22). */}
          <div className={`grid gap-2.5 lg:hidden ${owner ? "grid-cols-3" : "grid-cols-2"}`}>
            <MiniStat value={c.signedUp} label="signed up" />
            <MiniStat value={c.paying} label="paying" />
            {owner && <MiniStat value={naira(c.earnedThisCycle)} label={`this ${cycle}`} />}
          </div>

          {o.weakTopics && o.weakTopics.topics.length > 0 && (
            <Panel title={`Weakest topics, ${o.weakTopics.stage}`} className="hidden lg:flex">
              {o.weakTopics.topics.slice(0, 5).map((t) => (
                <TopicBar key={t.name} name={t.name} value={`${Math.round(t.pct)}%`} pct={t.pct} />
              ))}
            </Panel>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <Attention o={o} />
          {o.weekly && o.weekly.length > 0 && <Weekly weeks={o.weekly} />}
        </div>
      </div>

      {owner && (
        <ButtonLink href="/centre/share" kind="secondary" icon="share" full className="lg:hidden">
          Share my link
        </ButtonLink>
      )}
    </>
  );
}

function Focus({ focus }: { focus: NonNullable<Overview["focus"]> }) {
  return (
    <section className="flex flex-col gap-2 rounded-[24px] bg-sky p-6 text-navy lg:p-5">
      <span className="text-[15px] font-bold lg:text-[12px]">Cover this next in class</span>
      <h2 className="font-display text-[44px] leading-[1.05] font-extrabold tracking-[-0.03em] lg:text-[32px]">{focus.topic}</h2>
      <p className="text-[18px] leading-snug lg:text-[14px]">
        {focus.students} {focus.stage} students average {Math.round(focus.average)}% on it{focus.lowest === false ? "." : ", the lowest of any topic."}
      </p>
      <div className="pt-3">
        <ButtonLink href="/centre/scorecards" full className="lg:w-auto lg:flex-none">See their scorecards</ButtonLink>
      </div>
    </section>
  );
}

function Attention({ o }: { o: Overview }) {
  const list = o.attention.slice(0, 3);
  return (
    <section className="flex flex-col gap-1 lg:rounded-[20px] lg:border-[1.5px] lg:border-line lg:p-5">
      <h2 className="pb-1 text-[22px] font-bold lg:text-[16px]">Need attention</h2>
      {list.length === 0 ? (
        <p className="py-2 text-[15px] text-ink2">Nobody right now. Everyone sharing scores is practising and holding steady.</p>
      ) : (
        <ul className="flex flex-col">
          {list.map((s, i) => (
            <li key={s.id} className={i ? "border-t border-line" : ""}>
              <Link href={`/centre/students/${s.id}`} className="-mx-2 flex items-center gap-4 rounded-[12px] px-2 py-3 hover:bg-raised lg:gap-3 lg:py-2.5">
                <Initials text={ini(s.name)} size={44} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="truncate text-[18px] lg:text-[14px]">{s.name}</strong>
                  <span className="text-[15px] text-ink2 lg:text-[12px]">{s.reason}</span>
                </span>
                <Icon name="chevR" size={20} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {o.counts.needAttention > list.length && (
        <ButtonLink href="/centre/students?attention=1" kind="secondary" size="md" full className="mt-2">
          See all {o.counts.needAttention}
        </ButtonLink>
      )}
    </section>
  );
}

function Weekly({ weeks }: { weeks: { label: string; tests: number }[] }) {
  const max = Math.max(1, ...weeks.map((w) => w.tests));
  return (
    <Panel title="Tests taken each week" className="hidden lg:flex">
      <div className="flex h-[124px] items-end gap-2.5" role="img" aria-label={weeks.map((w) => `${w.label}: ${w.tests} tests`).join(", ")}>
        {weeks.map((w, i) => (
          <div key={w.label} className="flex flex-1 flex-col items-center gap-1.5">
            <div className={`w-full rounded-t-[8px] rounded-b-[4px] ${i === weeks.length - 1 ? "bg-ink" : "bg-sky"}`} style={{ height: `${Math.max(4, (w.tests / max) * 100)}px` }} title={`${w.tests} tests`} />
            <span className="text-[12px] text-ink2">{w.label}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
