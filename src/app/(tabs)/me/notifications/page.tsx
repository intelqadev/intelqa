"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { Skeleton } from "@/components/ui/kit";
import type { Glyph } from "@/components/ui/icon";
import { Empty, LoadError, Page, PageHead, Row, Tile } from "@/components/account/ui";

type Note = { id: string; kind: string; title: string; body: string; url: string | null; readAt: string | null; createdAt: string };

const LOOK: Record<string, [Glyph, "sky" | "coral" | "raised"]> = {
  daily: ["calendar", "sky"],
  quiz: ["calendar", "sky"],
  challenge: ["users", "coral"],
  score_corrected: ["refresh", "raised"],
  paper: ["file", "raised"],
  rank: ["board", "raised"],
  premium: ["gem", "raised"],
  streak: ["flame", "raised"],
  name: ["profile", "raised"],
};

const LAGOS = 3600e3;
const dayOf = (t: number) => Math.floor((t + LAGOS) / 864e5);

/** I8: everything we've sent, including corrected scores. Opening the list marks it read. */
export default function Notifications() {
  const { data, error, reload } = useApi<{ notifications: Note[] }>("/me/notifications");
  const { refresh } = useAuth();
  // Read once per visit, so the groups don't shift while the page is open.
  const [now] = useState(() => Date.now());
  const hasUnread = !!data?.notifications.some((n) => !n.readAt);
  useEffect(() => {
    if (hasUnread) api("/me/notifications/read", { method: "POST" }).then(() => refresh()).catch(() => {});
  }, [hasUnread, refresh]);

  if (data && !data.notifications.length) {
    return (
      <Page width="narrow">
        <PageHead title="Notifications" />
        <Empty glyph="bell" title="Nothing yet">New papers, corrected scores and challenges from friends show up here.</Empty>
      </Page>
    );
  }

  const today = dayOf(now);
  const groups: [string, Note[]][] = [["Today", []], ["This week", []], ["Earlier", []]];
  for (const n of data?.notifications ?? []) {
    const age = today - dayOf(new Date(n.createdAt).getTime());
    groups[age < 1 ? 0 : age < 7 ? 1 : 2][1].push(n);
  }

  return (
    <Page width="list">
      <PageHead title="Notifications" />
      {error && !data && <div className="pt-5"><LoadError title="Notifications did not load" message={error.message} onRetry={reload} /></div>}
      {!data && !error && <div className="flex flex-col gap-3 pt-6" aria-busy="true">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[68px]" />)}</div>}
      {groups.filter(([, list]) => list.length).map(([label, list]) => (
        <section key={label} className="flex flex-col pt-5">
          <h2 className="pb-1 text-[16px] font-bold text-ink lg:text-[12px]">{label}</h2>
          {list.map((n, i) => {
            const [glyph, tone] = LOOK[n.kind] ?? LOOK.name;
            return (
              <Row
                key={n.id}
                lead={<><span className="lg:hidden"><Tile glyph={glyph} tone={tone} size={68} icon={24} /></span><span className="hidden lg:block"><Tile glyph={glyph} tone={tone} size={40} icon={18} /></span></>}
                title={n.title}
                sub={n.body}
                href={n.url && n.url !== "/me/notifications" ? n.url : undefined}
                chevron={false}
                last={i === list.length - 1}
              />
            );
          })}
        </section>
      ))}
    </Page>
  );
}
