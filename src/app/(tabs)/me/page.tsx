"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { useDownloads, usePendingSync } from "@/lib/use-downloads";
import { longDate } from "@/lib/premium";
import { Skeleton } from "@/components/ui/kit";
import { ButtonLink } from "@/components/ui/button";
import { AccountStyles, Columns, LevelRing, Page, Row, Section, Stat } from "@/components/account/ui";
import { BadgeDot } from "@/components/account/badge";
import type { MeX, Scorecard } from "@/components/account/types";
import { whoLine } from "@/components/account/who";

/** I1: who you are, your level, and everything else you own. */
export default function MePage() {
  const { me: raw, refresh } = useAuth();
  const me = raw as MeX | null;
  const pending = usePendingSync();
  const downloads = useDownloads();
  const { data: card } = useApi<Scorecard>("/me/scorecard");
  const { data: marks } = useApi<{ bookmarks: unknown[] }>("/me/bookmarks");
  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!me) {
    return (
      <Page width="wide">
        <div className="flex flex-col gap-4 pt-6" aria-busy="true">
          <Skeleton className="h-16 w-2/3 rounded-full" />
          <Skeleton className="h-[112px] rounded-[28px]" />
          <Skeleton className="h-[68px] rounded-[18px]" />
        </div>
      </Page>
    );
  }
  const lvl = me.xp.level;
  const span = lvl.next ? lvl.next.xp - lvl.xp : 1;
  const progress = lvl.next ? Math.min(1, (me.xp.total - lvl.xp) / span) : 1;
  const earned = me.badges.filter((b) => b.earned).length;
  // Earned ones first, then the next ones to aim for.
  const preview = me.badges.map((b, i) => ({ ...b, i })).sort((a, b) => Number(b.earned) - Number(a.earned)).slice(0, 4);
  const premium = me.premium;
  const nCourses = downloads.courses?.length ?? 0;
  const nMarks = marks?.bookmarks.length ?? null;

  const main = (
    <>
      <div className="flex items-center gap-4 pt-6 lg:pt-0">
        <span className="flex h-16 w-16 flex-none items-center justify-center rounded-full bg-sky text-[18px] font-bold text-navy lg:h-[46px] lg:w-[46px] lg:text-[12px]" aria-hidden>{me.initials}</span>
        <span className="flex min-w-0 flex-col">
          <strong className="truncate font-display text-[28px] text-ink lg:text-[22px]">{me.displayName}</strong>
          <span className="truncate text-[15px] text-ink2 lg:text-[12px]">{whoLine(me)}</span>
        </span>
      </div>

      <Link href="/me/levels" className="iq-podium1 mt-5 flex items-center gap-5 rounded-[28px] p-5 lg:mt-4 lg:rounded-[22px] lg:px-4 lg:py-4" aria-label={`Level ${lvl.n}, ${lvl.name}. See every level`}>
        <LevelRing n={lvl.n} size={76} progress={progress} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <strong className="text-[19px] font-bold lg:text-[15px]">{lvl.name}</strong>
          <span className="text-[15px] opacity-85 lg:text-[12px]">{lvl.next ? `${lvl.toNext.toLocaleString()} XP to ${lvl.next.name}` : "Top level. Well done."}</span>
          <span className="mt-1 block h-2 w-full max-w-[175px] overflow-hidden rounded-full bg-[#E6EBF0]">
            <span className="block h-full rounded-full bg-sky" style={{ width: `${progress * 100}%` }} />
          </span>
        </span>
      </Link>

      <div className="flex gap-2.5 pt-4 lg:gap-2">
        <Stat value={`${me.streak.current} day${me.streak.current === 1 ? "" : "s"}`} label={`${me.streak.freezes} freeze${me.streak.freezes === 1 ? "" : "s"}`} href="/me/streak" />
        <Stat value={me.streak.questionsAnswered.toLocaleString()} label="answered" />
        <Stat value={me.streak.accuracy != null ? `${me.streak.accuracy}%` : "None yet"} label="right" />
      </div>

      <Section className="pt-6 lg:pt-5" title="Badges" right={<Link href="/me/badges" className="min-h-11 content-center text-[15px] font-bold text-ink lg:text-[12px]">{earned} of {me.badges.length}</Link>} />
      <Link href="/me/badges" className="flex justify-between gap-2 pt-3" aria-label="See all badges">
        {preview.map((b) => <BadgeDot key={b.key} glyph={b.glyph} earned={b.earned} index={b.i} size={60} name={b.name} />)}
      </Link>
    </>
  );

  const menu = (
    <div className="flex flex-col pt-2 lg:pt-0">
      <Row glyph="award" title="My scorecard" sub={card ? (card.tests ? `Average ${card.average ?? 0}%, ${card.tests} test${card.tests === 1 ? "" : "s"}` : "No tests yet") : undefined} href="/me/scorecard" />
      <Row
        glyph="gem"
        title="Premium"
        sub={premium?.until ? `Until ${longDate(premium.until)}` : premium && !premium.limitsOn ? "Everything is free for now" : "Free plan"}
        href="/me/premium"
      />
      <Row glyph="share" title="Your week" href="/me/week" />
      <Row
        glyph="bell"
        title="Notifications"
        href="/me/notifications"
        right={me.unread ? <span className="flex h-7 min-w-7 items-center justify-center rounded-[8px] bg-chip px-2 text-[14px] font-bold text-on-chip" aria-label={`${me.unread} unread`}>{me.unread}</span> : undefined}
      />
      <Row glyph="file" title="Bookmarks" sub={nMarks != null ? `${nMarks} question${nMarks === 1 ? "" : "s"}` : undefined} href="/me/bookmarks" />
      <Row glyph="download" title="Downloads" sub={downloads.courses ? `${nCourses} course${nCourses === 1 ? "" : "s"}` : undefined} href="/me/downloads" />
      <Row glyph="offline" title="Waiting to sync" sub={pending.length ? `${pending.length} result${pending.length === 1 ? "" : "s"}` : "Everything sent"} href="/me/sync" />
      {me.ambassador && <Row glyph="userPlus" title="Ambassador" sub="Your link and the students you brought" href="/me/ambassador" />}
      <Row glyph="sliders" title="Settings" href="/me/settings" last />
      {me.role !== "student" && (
        <div className="pt-4">
          <ButtonLink href="/admin" kind="secondary" full>Open the admin dashboard</ButtonLink>
        </div>
      )}
    </div>
  );

  return (
    <Page width="wide">
      <AccountStyles />
      <Columns main={main} side={menu} />
    </Page>
  );
}
