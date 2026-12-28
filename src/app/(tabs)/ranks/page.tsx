"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { usePendingSync } from "@/lib/use-downloads";
import { startOnline } from "@/lib/start";
import { inviteUrl } from "@/lib/invite";
import type { Board, BoardRow, Home } from "@/lib/types";
import { Banner, Skeleton, initials, useToast } from "@/components/ui/kit";
import { CourseTile } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { AccountStyles, Empty, Modal, Page, Row as ListRow } from "@/components/account/ui";
import type { MeX } from "@/components/account/types";
import { MIN_RANKED_ATTEMPTS } from "@/shared/game";

type Tab = "course" | "department" | "institution" | "stage" | "friends" | "daily";
const TAB_KEY = "iq-ranks-tab";

const LAGOS_OFFSET_MS = 60 * 60 * 1000;

/** Next midnight in Lagos (UTC+1, no DST). */
function nextLagosMidnight(at: number) {
  const day = 864e5;
  return Math.floor((at + LAGOS_OFFSET_MS) / day) * day + day - LAGOS_OFFSET_MS;
}

/** Wall clock that ticks from an interval. */
function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

const hms = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
};
/** "5:18" */
const mss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

const fmtValue = (r: BoardRow, board: Board) =>
  board.rankedBy === "xp" ? r.value.toLocaleString() : board.rankedBy === "score_then_time" ? `${r.value}, ${mss(r.extra ?? 0)}` : String(Math.round(r.value));

const firstName = (n: string) => n.split(/\s+/)[0];

/** H1–H8b: course, department, school (or paper and stage for exam paths), friends and daily boards. */
export default function Ranks() {
  const { me: rawMe } = useAuth();
  const me = rawMe as MeX | null;
  const exam = me?.path === "professional" || me?.path === "jamb";
  const tabs: [Tab, string][] = exam
    ? [
        ["course", me?.path === "jamb" ? "Subject" : "Paper"],
        ["stage", me?.path === "jamb" ? "JAMB" : [me?.institution?.shortCode, me?.stage].filter(Boolean).join(" ") || "Stage"],
        ["friends", "Friends"],
        ["daily", "Daily"],
      ]
    : [["course", "Course"], ["department", "Department"], ["institution", "School"], ["friends", "Friends"], ["daily", "Daily"]];
  const [saved, setSaved] = useState<Tab>(() => {
    try {
      return (localStorage.getItem(TAB_KEY) as Tab | null) ?? "course";
    } catch {
      return "course";
    }
  });
  const tab: Tab = tabs.some(([t]) => t === saved) ? saved : "course";
  const [picked, setCourseId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const live = me?.courses.filter((c) => c.status === "live") ?? [];
  const courseId = picked ?? (live[0] ?? me?.courses[0])?.id ?? null;
  const course = me?.courses.find((c) => c.id === courseId);
  const [period, setPeriod] = useState<"week" | "all">("week");

  const path =
    tab === "course" || tab === "daily" || tab === "stage"
      ? courseId ? `/leaderboard?board=${tab}&course=${courseId}` : null
      : tab === "friends"
        ? "/leaderboard?board=friends&metric=xp"
        : `/leaderboard?board=${tab}&period=${period}`;
  const { data, loading, error, staleAt, reload } = useApi<Board>(path);
  // Places moved this week and ranked tests so far, from Home's saved copy when there is one.
  const { data: home } = useApi<Home>(tab === "course" ? "/home" : null);
  const homeCourse = home?.courses.find((c) => c.id === courseId);
  const pending = usePendingSync().length;

  function pick(t: Tab) {
    setSaved(t);
    try {
      localStorage.setItem(TAB_KEY, t);
    } catch {}
  }

  const title = <h1 className="pt-6 font-display text-[44px] text-ink lg:pt-0 lg:text-[30px]">Ranks</h1>;

  // H8
  if (me?.hiddenFromBoards) {
    const held = me.heldIn?.length ? me.heldIn.join(" and ") : null;
    const subject = encodeURIComponent(`Fair-play review${held ? `, ${held}` : ""}`);
    return (
      <Page width="narrow">
        {title}
        <Tabs tabs={tabs} tab={tab} onPick={pick} />
        <Empty
          glyph="report"
          tone="raised"
          title="You're hidden from leaderboards"
          action={<ButtonLink href={`mailto:support@intelqa.app?subject=${subject}`} external full className="lg:w-[200px] lg:flex-none">Ask for a review</ButtonLink>}
          second={<Button kind="quiet" full className="lg:w-auto lg:flex-none" onClick={() => setRulesOpen(true)}>Read the fair play rules</Button>}
        >
          Some of your tests were answered faster than anyone can read them. You can still practise, and your XP is safe.
        </Empty>
        <Modal open={rulesOpen} onClose={() => setRulesOpen(false)} label="Fair play rules">
          <strong className="font-display text-[28px] text-ink">Fair play rules</strong>
          <ul className="flex list-disc flex-col gap-3 pl-5 text-[16px] leading-relaxed text-ink2">
            <li>Boards rank what you can do in exam conditions. Tests answered in under about 3 seconds a question with very high accuracy are held for a person to check.</li>
            <li>Held tests still earn XP and still count for your streak.</li>
            <li>Sharing answers during a live exam, or using more than one account, gets an account suspended.</li>
            <li>A person checks every hold. If it was fair, your tests go back on the boards.</li>
          </ul>
          <Button full onClick={() => setRulesOpen(false)}>Got it</Button>
        </Modal>
      </Page>
    );
  }

  // H1 error: the board never arrived and there's no saved copy.
  if (!data && error && !loading) {
    return (
      <Page width="narrow">
        {title}
        <Empty glyph="report" tone="raised" title="Ranks did not load" action={<Button full className="lg:w-[168px] lg:flex-none" onClick={reload}>Try again</Button>}>
          Your own scores are safe. Try again in a moment.
        </Empty>
      </Page>
    );
  }

  const board = data;
  const head = (() => {
    if (tab === "course") {
      const professional = me?.path === "professional";
      const caption = professional
        ? me?.diet ? `Everyone writing ${me.diet.name.replace(/\s*diet$/i, "")}` : "Everyone on this paper"
        : me?.path === "jamb" ? "Everyone writing this year" : "Course score, resets end of semester";
      return (
        <button type="button" onClick={() => setPickerOpen(true)} className="flex w-full items-center gap-4 rounded-[16px] py-1 text-left hover:bg-raised/60" aria-label="Change course">
          <CourseTile code={course?.code ?? "?"} size={48} tone={professional ? "bg-raised" : undefined} />
          <span className="flex min-w-0 flex-1 flex-col">
            <strong className="truncate text-[19px] font-bold text-ink lg:text-[15px]">{professional ? (course?.title ?? course?.code) : course?.code}</strong>
            <span className="truncate text-[16px] text-ink2 lg:text-[13px]">{caption}</span>
          </span>
          <Icon name="chevD" size={22} color="var(--ink2)" />
        </button>
      );
    }
    if (tab === "department" || tab === "institution") {
      return (
        <div className="flex items-center gap-3">
          <span className="flex min-w-0 flex-1 flex-col">
            <strong className="truncate text-[19px] font-bold text-ink lg:text-[15px]">{tab === "department" ? (me?.department?.name ?? "Your department") : (me?.institution?.name ?? "Your school")}</strong>
            <span className="text-[16px] text-ink2 lg:text-[13px]">{period === "week" ? (tab === "department" ? "Resets Monday" : "XP this week") : "XP, all time"}</span>
          </span>
          <div className="flex gap-2" role="group" aria-label="Period">
            <Chip on={period === "week"} onClick={() => setPeriod("week")}>This week</Chip>
            <Chip on={period === "all"} onClick={() => setPeriod("all")}>All time</Chip>
          </div>
        </div>
      );
    }
    if (tab === "stage") {
      return (
        <span className="flex flex-col">
          <strong className="text-[19px] font-bold text-ink lg:text-[15px]">{tabs.find(([t]) => t === "stage")?.[1]}</strong>
          <span className="text-[16px] text-ink2 lg:text-[13px]">XP this week</span>
        </span>
      );
    }
    if (tab === "daily") return <DailyHead code={course?.code ?? ""} resetsAt={board?.resetsAt ?? null} onPick={() => setPickerOpen(true)} />;
    return null;
  })();

  const notRanked = tab === "course" && board && !board.me;
  const podium = board && !notRanked && tab !== "friends" && board.top.length >= 3 ? [board.top[1], board.top[0], board.top[2]] : null;
  const rest = board ? (podium ? board.top.slice(3) : board.top) : [];
  // Phones show only the rows near you under the podium; the top 4–10 sit behind a gap.
  const near = board?.around ?? [];
  const meInTop = !!board?.top.some((r) => r.me);
  const topRows = podium && near.length && !meInTop ? rest.slice(0, 2) : rest;
  const moved = homeCourse?.moved ?? null;
  const youSub = tab === "course" && moved ? `You, ${moved > 0 ? "up" : "down"} ${Math.abs(moved)} this week` : "You";

  const left = (
    <>
      {title}
      <Tabs tabs={tabs} tab={tab} onPick={pick} />
      {staleAt && (
        <div className="pt-3">
          <Banner icon="offline">
            Offline. Board as of {new Date(staleAt).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase()}.
            {pending > 0 && ` ${pending} ${pending === 1 ? "result" : "results"} will sync when you reconnect.`}
          </Banner>
        </div>
      )}
      {board && head && <div className="pt-5 lg:pt-4">{head}</div>}
      {!board && <PodiumSkeleton />}
      {notRanked && courseId && (
        <NotRanked code={course?.code ?? ""} courseId={courseId} ranked={homeCourse?.rankedAttempts ?? 0} />
      )}
      {podium && board && <Podium rows={podium} board={board} />}
      {tab === "friends" && board && board.total > 1 && (
        <div className="hidden lg:block"><ChallengeCard code={me?.inviteCode ?? ""} /></div>
      )}
    </>
  );

  const right = !board ? (
    <RowsSkeleton />
  ) : tab === "friends" && board.total <= 1 ? (
    <FriendsEmpty code={me?.inviteCode ?? ""} />
  ) : (
    <div className="flex flex-col pt-4 lg:pt-0">
      {topRows.map((r) => <RankRow key={r.userId} r={r} board={board} sub={r.me ? youSub : undefined} />)}
      {near.length > 0 && !meInTop && (
        <>
          {topRows.length > 0 && <hr className="my-3 border-line" />}
          {near.map((r) => <RankRow key={r.userId} r={r} board={board} sub={r.me ? youSub : undefined} />)}
        </>
      )}
      {!board.top.length && <p className="py-6 text-[16px] text-ink2">Nobody on this board yet. Be the first.</p>}
      {tab === "friends" && <div className="lg:hidden"><ChallengeCard code={me?.inviteCode ?? ""} /></div>}
    </div>
  );

  return (
    <Page width="wide">
      <AccountStyles />
      <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-[42px]">
        <div className="flex min-w-0 flex-col">{left}</div>
        <div className="flex min-w-0 flex-col" aria-busy={!board}>{right}</div>
      </div>
      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} label="Pick a course">
        <strong className="font-display text-[26px] text-ink">{me?.path === "professional" ? "Pick a paper" : me?.path === "jamb" ? "Pick a subject" : "Pick a course"}</strong>
        <div className="flex flex-col">
          {me?.courses.map((c, i) => (
            <ListRow
              key={c.id}
              lead={<CourseTile code={c.code} size={44} />}
              title={me.path === "professional" ? c.title : c.code}
              sub={me.path === "professional" ? c.code : c.title}
              right={c.id === courseId ? <Icon name="check" size={20} label="Showing" /> : undefined}
              chevron={false}
              onClick={() => {
                setCourseId(c.id);
                setPickerOpen(false);
              }}
              last={i === me.courses.length - 1}
            />
          ))}
        </div>
      </Modal>
    </Page>
  );
}

/** Board pills: grey at rest, navy (white in dark) when on; they scroll sideways on phones. */
function Tabs({ tabs, tab, onPick }: { tabs: [Tab, string][]; tab: Tab; onPick: (t: Tab) => void }) {
  return (
    <div className="no-scrollbar -mx-6 flex gap-2.5 overflow-x-auto px-6 pt-5 lg:mx-0 lg:gap-1.5 lg:px-0 lg:pt-4" role="tablist" aria-label="Boards">
      {tabs.map(([t, label]) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={tab === t}
          onClick={() => onPick(t)}
          className={`h-[52px] flex-none rounded-[16px] px-5 text-[17px] font-bold whitespace-nowrap transition-colors duration-[120ms] lg:h-[30px] lg:rounded-[10px] lg:px-2.5 lg:text-[12px] ${tab === t ? "bg-chip text-on-chip" : "bg-raised text-ink hover:bg-raised2"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`h-[52px] rounded-[16px] px-4 text-[17px] font-bold whitespace-nowrap lg:h-[30px] lg:rounded-[10px] lg:px-2.5 lg:text-[12px] ${on ? "bg-chip text-on-chip" : "bg-raised text-ink hover:bg-raised2"}`}>
      {children}
    </button>
  );
}

function DailyHead({ code, resetsAt, onPick }: { code: string; resetsAt: string | null; onPick: () => void }) {
  const now = useNow(1000);
  const ends = resetsAt ? new Date(resetsAt).getTime() : nextLagosMidnight(now);
  return (
    <div className="flex items-center gap-3">
      <button type="button" onClick={onPick} className="flex min-w-0 flex-1 flex-col text-left" aria-label="Change course">
        <strong className="truncate text-[19px] font-bold text-ink lg:text-[15px]">{code}, today</strong>
        <span className="text-[16px] text-ink2 lg:text-[13px]">Score, then time</span>
      </button>
      <span className="text-[22px] font-bold text-ink tabular lg:text-[17px]" aria-label="Time until the board resets">{hms((ends - now) / 1000)}</span>
    </div>
  );
}

function Podium({ rows, board }: { rows: BoardRow[]; board: Board }) {
  return (
    <div className="flex items-end gap-2.5 pt-6 lg:gap-1.5 lg:pt-5" aria-label="Top three">
      {rows.map((p, n) => {
        const first = n === 1;
        return (
          <div key={p.userId} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className={`flex h-[56px] w-[56px] items-center justify-center rounded-full text-[17px] font-bold lg:h-8 lg:w-8 lg:text-[11px] ${p.me ? "bg-sky text-navy" : "bg-raised text-ink"}`} aria-hidden>{initials(p.name)}</span>
            <span className="max-w-full truncate text-[17px] font-bold text-ink lg:text-[11px]">{p.me ? "You" : firstName(p.name)}</span>
            <div
              className={`flex w-full flex-col items-center justify-center rounded-t-[22px] lg:rounded-t-[14px] ${first ? "iq-podium1" : "bg-raised text-ink"} ${first ? "h-[166px] lg:h-[98px]" : n === 0 ? "h-[124px] lg:h-[74px]" : "h-[98px] lg:h-[58px]"}`}
            >
              <strong className="font-display text-[46px] leading-none lg:text-[28px]">{p.rank}</strong>
              <span className="pt-1.5 text-[16px] font-bold tabular lg:text-[11px]">{fmtValue(p, board)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RankRow({ r, board, sub }: { r: BoardRow; board: Board; sub?: string }) {
  return (
    <div className={`flex min-h-[64px] items-center gap-4 rounded-[18px] px-4 py-2.5 lg:min-h-[44px] lg:gap-3 lg:rounded-[12px] lg:px-2.5 ${r.me ? "bg-sky text-navy" : "text-ink"}`}>
      <span className="w-9 flex-none text-[18px] font-bold tabular lg:w-7 lg:text-[14px]">{r.rank}</span>
      <span className={`flex h-[52px] w-[52px] flex-none items-center justify-center rounded-full text-[16px] font-bold lg:h-8 lg:w-8 lg:text-[11px] ${r.me ? "bg-white text-navy" : "bg-raised text-ink"}`} aria-hidden>{initials(r.name)}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[19px] font-bold lg:text-[14px]">{r.name}</span>
        {sub && <span className="text-[16px] lg:text-[12px]">{sub}</span>}
      </span>
      <strong className="flex-none text-[19px] font-bold tabular lg:text-[14px]">{fmtValue(r, board)}</strong>
    </div>
  );
}

/** H2: not on this course board yet. */
function NotRanked({ code, courseId, ranked }: { code: string; courseId: string; ranked: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const need = Math.max(1, MIN_RANKED_ATTEMPTS - ranked);
  return (
    <section className="mt-6 flex flex-col gap-3 rounded-[28px] bg-sky p-7 text-navy lg:mt-5 lg:gap-2 lg:rounded-[22px] lg:p-5">
      <strong className="font-display text-[40px] leading-[1.08] lg:text-[26px]">{need} more test{need === 1 ? "" : "s"} to join this board</strong>
      <span className="text-[17px] leading-snug lg:text-[14px]">You need {MIN_RANKED_ATTEMPTS} ranked tests, so one lucky run cannot top it.</span>
      <span className="mt-2 block h-2.5 w-full overflow-hidden rounded-full bg-white/80" role="progressbar" aria-valuenow={ranked} aria-valuemin={0} aria-valuemax={MIN_RANKED_ATTEMPTS} aria-label={`${code} ranked tests`}>
        <span className="block h-full rounded-full bg-navy" style={{ width: `${(Math.min(ranked, MIN_RANKED_ATTEMPTS) / MIN_RANKED_ATTEMPTS) * 100}%` }} />
      </span>
      <Button
        full
        className="mt-1 !bg-navy !text-white lg:w-auto lg:flex-none"
        loading={busy}
        working="Starting"
        onClick={async () => {
          setBusy(true);
          try {
            router.push(await startOnline({ mode: "drill", courseId, size: 10 }));
          } catch {
            setBusy(false);
          }
        }}
      >
        Start a quick drill
      </Button>
    </section>
  );
}

function share(text: string) {
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
}
const inviteText = (code: string) => `Practise past questions with me on IntelQA. Join with my link: ${inviteUrl(code)}`;

/** H5: under the friends board. */
function ChallengeCard({ code }: { code: string }) {
  return (
    <div className="flex flex-col gap-3 pt-6 lg:pt-5">
      <section className="flex flex-col gap-2 rounded-[28px] bg-coral p-7 text-navy lg:rounded-[22px] lg:p-5">
        <strong className="text-[21px] font-bold lg:text-[17px]">Beat someone you know</strong>
        <span className="text-[17px] leading-snug lg:text-[14px]">Sit a paper, then send them your score.</span>
        <div className="pt-3">
          <ButtonLink href="/c/new" icon="users" full className="!bg-navy !text-white lg:w-auto lg:flex-none">Challenge a friend</ButtonLink>
        </div>
      </section>
      <Button kind="secondary" full onClick={() => share(inviteText(code))}>Invite on WhatsApp</Button>
    </div>
  );
}

/** H6 */
function FriendsEmpty({ code }: { code: string }) {
  const toast = useToast();
  return (
    <>
      <Empty
        glyph="users"
        tone="coral"
        title="Practise with your guys"
        action={<Button full className="lg:w-[200px] lg:flex-none" onClick={() => share(inviteText(code))}>Invite on WhatsApp</Button>}
        second={
          <Button
            kind="quiet"
            full
            className="lg:w-auto lg:flex-none"
            onClick={async () => {
              await navigator.clipboard.writeText(inviteUrl(code)).catch(() => {});
              toast.show("Link copied", "Send it to your class or hostel group.");
            }}
          >
            Copy my link
          </Button>
        }
      >
        Anyone who joins with your link shows up here, and you show up on theirs.
      </Empty>
      {toast.node}
    </>
  );
}

function PodiumSkeleton() {
  return (
    <div className="flex items-end gap-2.5 pt-6 lg:w-[264px] lg:gap-1.5 lg:pt-5" aria-hidden>
      <Skeleton className="h-[124px] flex-1 rounded-[20px] lg:h-[74px] lg:rounded-[12px]" />
      <Skeleton className="h-[166px] flex-1 rounded-[20px] lg:h-[98px] lg:rounded-[12px]" />
      <Skeleton className="h-[98px] flex-1 rounded-[20px] lg:h-[58px] lg:rounded-[12px]" />
    </div>
  );
}

function RowsSkeleton() {
  return (
    <div className="flex flex-col gap-4 pt-6 lg:gap-3 lg:pt-0" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 lg:gap-3">
          <Skeleton className="h-5 w-7 rounded-full lg:h-3 lg:w-4" />
          <Skeleton className="h-[52px] w-[52px] rounded-full lg:h-8 lg:w-8" />
          <Skeleton className="h-5 w-[50%] rounded-full lg:h-3 lg:w-[33%]" />
          <span className="flex-1" />
          <Skeleton className="h-5 w-10 rounded-full lg:h-3 lg:w-6" />
        </div>
      ))}
    </div>
  );
}
