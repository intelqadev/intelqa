"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth";
import { useOnline } from "@/lib/use-online";
import { startOnline } from "@/lib/start";
import type { ApiError } from "@/lib/api";
import { isPremiumError } from "@/lib/premium";
import type { Board, Home } from "@/lib/types";
import { Banner, Skeleton } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { BackBar, StatBox, StatePage, courseName, type MeMore } from "@/components/practice/ui";
import { DailyResult } from "@/components/practice/daily";

export default function DailyPage() {
  return (
    <Suspense>
      <Daily />
    </Suspense>
  );
}

/** D10 before playing, D11 after. */
function Daily() {
  const courseId = useSearchParams().get("course") ?? "";
  const { me } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const board = useApi<Board>(courseId && online ? `/leaderboard?board=daily&course=${courseId}` : null);
  const { data: home } = useApi<Home>("/me/home");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const course = me?.courses.find((c) => c.id === courseId);
  const name = course ? courseName(course, (me as MeMore | null)?.path) : "";
  const mine = home?.daily?.courseId === courseId ? home.daily.mine : null;

  if (!online) {
    return (
      <div className="px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
        <StatePage head={<BackBar />} glyph="offline" title="No network" actions={<ButtonLink href="/practise" full className="lg:w-auto lg:flex-none">Practise saved papers</ButtonLink>}>
          Today&apos;s challenge needs data, so everyone gets the same set.
        </StatePage>
      </div>
    );
  }
  if (!board.data && board.loading) {
    return (
      <div className="flex flex-col gap-5 px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0" aria-busy="true" aria-label="Loading">
        <BackBar />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-28 w-4/5" />
        <div className="flex gap-2.5"><Skeleton className="h-[84px] flex-1 rounded-[18px]" /><Skeleton className="h-[84px] flex-1 rounded-[18px]" /><Skeleton className="h-[84px] flex-1 rounded-[18px]" /></div>
      </div>
    );
  }
  if (!board.data) {
    return (
      <div className="px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
        <StatePage head={<BackBar />} glyph="alert" title="This page did not load" actions={<Button full className="lg:w-auto lg:flex-none" onClick={board.reload}>Try again</Button>}>
          Your streak is safe. Check your connection and try again.
        </StatePage>
      </div>
    );
  }

  const data = board.data;
  if (data.me) {
    return (
      <DailyResult
        score={data.me.value}
        rank={data.me.rank}
        players={data.total}
        seconds={data.me.extra ?? null}
        resetsAt={data.resetsAt ?? home?.daily?.resetsAt ?? null}
        reviewHref={mine?.attemptId ? `/review?id=${mine.attemptId}&filter=all` : null}
      />
    );
  }

  const started = mine && mine.score == null;
  return (
    <div className="flex flex-1 flex-col px-6 lg:mx-auto lg:w-full lg:max-w-[720px] lg:px-0">
      <BackBar />
      <span className="text-[15px] font-bold">Today&apos;s challenge</span>
      <h1 className="pt-3 font-display text-[44px] leading-[1.02]">10 questions. Same for everyone.</h1>
      <p className="pt-4 pb-6 text-[18px] leading-snug">{name ? `${name}. ` : ""}Ranked by score, then by time. You get one go today.</p>
      <div className="flex gap-2.5">
        <StatBox value={data.total.toLocaleString()} label="played so far" />
        <StatBox value={data.top[0]?.value ?? "–"} label="best score" />
        <StatBox value="8 min" label="at most" />
      </div>
      <div className="flex items-center gap-4 py-6">
        <Icon name="flame" size={24} />
        <strong className="text-[18px]">Counts toward your streak</strong>
      </div>
      {err && <Banner tone="bad" icon="alert">{err}</Banner>}
      <div className="mt-auto pt-6 pb-6 lg:mt-0 lg:pb-0">
        {started ? (
          <ButtonLink href={`/session?id=${mine!.attemptId}`} full className="lg:w-[220px] lg:flex-none">Finish challenge</ButtonLink>
        ) : (
          <Button
            full
            loading={busy}
            working="Opening"
            className="lg:w-[220px] lg:flex-none"
            onClick={async () => {
              setBusy(true);
              setErr(null);
              try {
                router.push(await startOnline({ mode: "daily", courseId }));
              } catch (e) {
                if (!isPremiumError(e)) setErr((e as ApiError).message);
                setBusy(false);
              }
            }}
          >
            Start challenge
          </Button>
        )}
      </div>
    </div>
  );
}
