"use client";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { Skeleton } from "@/components/ui/kit";
import { Columns, Page, PageHead, Row, Section } from "@/components/account/ui";
import { PartnerLine, ShareScoresSwitch } from "@/components/account/partner";
import type { MeX } from "@/components/account/types";

type Body = { stages: { name: string }[] };

/** Setup owns the flow for changing any of this; we only send the student there. */
const change = (step: string) => `/setup?change=1&step=${step}`;

/** I11: the path summary, ways to change it, and the student's centre. */
export default function Preparing() {
  const { me: raw } = useAuth();
  const me = raw as MeX | null;
  const pro = me?.path === "professional";
  const jamb = me?.path === "jamb";
  const { data: body } = useApi<Body>(pro && me?.institution ? `/catalog/bodies/${me.institution.id}` : null);
  const stages = body?.stages.map((s) => s.name) ?? [];
  const next = me?.stage ? stages[stages.indexOf(me.stage) + 1] : undefined;

  if (!me) {
    return (
      <Page width="wide">
        <PageHead title="What I'm preparing for" />
        <Skeleton className="mt-6 h-[156px] rounded-[28px]" />
      </Page>
    );
  }

  const n = me.courses.length;
  const card = pro
    ? { kind: "Professional", title: [me.institution?.shortCode, me.stage].filter(Boolean).join(" "), sub: [me.diet?.name.replace(/\s*diet$/i, ""), `${n} paper${n === 1 ? "" : "s"}`].filter(Boolean).join(", ") }
    : jamb
      ? { kind: "JAMB", title: me.examDate ? `UTME ${new Date(me.examDate).getFullYear()}` : "UTME", sub: [`${n} subject${n === 1 ? "" : "s"}`, me.examDate ? `exam on ${new Date(me.examDate).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : null].filter(Boolean).join(", ") }
      : { kind: "University", title: me.institution?.name ?? "Your school", sub: [me.department?.name, me.level ? `${me.level} level` : null, `${n} course${n === 1 ? "" : "s"}`].filter(Boolean).join(", ") };

  const rows: { title: string; sub?: string; href: string }[] = pro
    ? [
        { title: "Change papers", href: change("papers") },
        next ? { title: `Move up to ${next}`, href: change("stage") } : { title: "Change level", href: change("stage") },
        { title: "Change exam diet", href: change("diet") },
      ]
    : jamb
      ? [
          { title: "Change subjects", href: change("subjects") },
          { title: "Change exam date", href: change("date") },
        ]
      : [
          { title: "Change courses", href: "/me/settings?courses=1" },
          { title: "Change level or department", href: change("level") },
        ];
  rows.push({ title: "Switch path", sub: "University, JAMB or professional", href: change("path") });

  const main = (
    <>
      <PageHead title="What I'm preparing for" />
      <section className="mt-6 flex flex-col gap-1 rounded-[28px] bg-sky p-7 text-navy lg:mt-5 lg:rounded-[22px] lg:p-4">
        <span className="text-[16px] font-bold lg:text-[11px]">{card.kind}</span>
        <strong className="text-[22px] font-bold lg:text-[15px]">{card.title}</strong>
        <span className="text-[19px] lg:text-[14px]">{card.sub}</span>
      </section>
      <div className="flex flex-col pt-4">
        {rows.map((r, i) => <Row key={r.title} title={r.title} sub={r.sub} href={r.href} last={i === rows.length - 1} />)}
      </div>
    </>
  );

  const side = (
    <>
      {me.partner && (
        <section className="flex flex-col pt-4 lg:pt-0">
          <Section title={me.partner.kind === "centre" ? "Your centre" : "Who brought you"} />
          <div className="pt-2"><PartnerLine partner={me.partner} /></div>
          <ShareScoresSwitch />
        </section>
      )}
      <p className="pt-6 text-[15px] text-ink2 lg:pt-5 lg:text-[12px]">Premium you have paid for carries on until it ends.</p>
    </>
  );

  return (
    <Page width="wide">
      <Columns main={main} side={side} />
    </Page>
  );
}
