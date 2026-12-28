"use client";
import { useAuth } from "@/lib/auth";
import { Tag } from "@/components/ui/kit";
import { LevelRing, Page, PageHead } from "@/components/account/ui";
import { LEVELS } from "@/shared/game";

/** I14: every level and the points it needs. */
export default function Levels() {
  const { me } = useAuth();
  const current = me?.xp.level.n ?? 1;
  return (
    <Page width="list">
      <PageHead title="Levels" sub="1 point per question, 2 more when you are right." />
      <ol className="flex flex-col pt-4">
        {LEVELS.map((l, i) => {
          const dim = l.n > current;
          return (
            <li key={l.n} className={`flex items-center gap-4 py-3.5 lg:py-2.5 ${i < LEVELS.length - 1 ? "border-b border-line" : ""}`} aria-current={l.n === current ? "step" : undefined}>
              <span className="lg:hidden"><LevelRing n={l.n} size={60} dim={dim} /></span>
              <span className="hidden lg:block"><LevelRing n={l.n} size={44} dim={dim} /></span>
              <span className="flex min-w-0 flex-1 flex-col">
                <strong className={`text-[18px] font-bold lg:text-[14px] ${dim ? "text-ink4" : "text-ink"}`}>{l.name}</strong>
                <span className={`text-[15px] lg:text-[12px] ${dim ? "text-ink4" : "text-ink2"}`}>{l.xp.toLocaleString()} points</span>
              </span>
              {l.n === current && <Tag tone="sky">You</Tag>}
            </li>
          );
        })}
      </ol>
    </Page>
  );
}
