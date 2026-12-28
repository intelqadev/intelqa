"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { currentSubscription, disablePush, enablePush, pushPermission } from "@/lib/push";
import { isIOS } from "@/lib/install";
import type { Me } from "@/lib/types";
import { Skeleton } from "@/components/ui/kit";
import { Switch } from "@/components/ui/form";
import { contentLine } from "@/components/quiz-card";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal, Page, Row } from "@/components/account/ui";
import { PartnerLine, ShareScoresSwitch } from "@/components/account/partner";
import type { MeX } from "@/components/account/types";
import { preparingLine } from "@/components/account/who";

type Theme = "light" | "dark" | "system";

function readTheme(): Theme {
  try {
    const t = localStorage.getItem("iq-theme");
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

function applyTheme(t: Theme) {
  try {
    if (t === "system") {
      localStorage.removeItem("iq-theme");
      delete document.documentElement.dataset.theme;
    } else {
      localStorage.setItem("iq-theme", t);
      document.documentElement.dataset.theme = t;
    }
  } catch {}
}

const Device = () => (<><span className="lg:hidden">phone</span><span className="hidden lg:inline">computer</span></>);
const THEME_NAME = { light: "Light", dark: "Dark", system: null } as const;

/** I9: what you're studying, notifications, this phone, and your account. */
export default function Settings() {
  return (
    <Suspense>
      <SettingsScreen />
    </Suspense>
  );
}

function SettingsScreen() {
  const { me: raw, signOut, setMe } = useAuth();
  const me = raw as MeX | null;
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [themeOpen, setThemeOpen] = useState(false);
  const [saver, setSaver] = useState(() => {
    try {
      return localStorage.getItem("iq-data-saver") !== "0";
    } catch {
      return true;
    }
  });
  // Home's "Add or remove" link opens the courses sheet straight away.
  const [coursesOpen, setCoursesOpen] = useState(useSearchParams().has("courses"));
  const [usage, setUsage] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setUsage(e.usage ?? null)).catch(() => {});
  }, []);

  if (!me) {
    return (
      <Page width="wide">
        <div className="flex flex-col gap-3 pt-6" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
      </Page>
    );
  }
  const exam = me.path === "professional" || me.path === "jamb";
  const unit = me.path === "professional" ? "paper" : me.path === "jamb" ? "subject" : "course";
  const label = (t: React.ReactNode) => <span className="pt-6 pb-1 text-[16px] font-bold text-ink lg:pt-5 lg:text-[12px]">{t}</span>;

  const left = (
    <>
      <div className="pt-3 pb-4 lg:pt-0"><BackButtonLink /></div>
      <h1 className="font-display text-[34px] text-ink lg:text-[30px]">Settings</h1>
      {label("Studying")}
      <Row glyph="file" title="What I'm preparing for" sub={preparingLine(me) || undefined} href="/me/preparing" />
      <Row
        glyph="list"
        title={exam ? (me.path === "jamb" ? "Subjects" : "Papers") : "Courses"}
        sub={`${me.courses.length} ${unit}${me.courses.length === 1 ? "" : "s"}`}
        href={exam ? "/setup?change=1&step=papers" : undefined}
        onClick={exam ? undefined : () => setCoursesOpen(true)}
        last
      />
      {label("Notifications")}
      <NotificationSwitches />
      {me.partner && (
        <>
          {label(me.partner.kind === "centre" ? "Your centre" : "Who brought you")}
          <PartnerLine partner={me.partner} />
          <ShareScoresSwitch />
        </>
      )}
    </>
  );

  const right = (
    <>
      {label(<>This <Device /></>)}
      <Switch
        on={saver}
        label="Data saver"
        sub="Diagrams load when you tap them"
        onChange={(v) => {
          setSaver(v);
          try {
            localStorage.setItem("iq-data-saver", v ? "1" : "0");
          } catch {}
        }}
      />
      <Row title="Appearance" chevron onClick={() => setThemeOpen(true)} right={<span className="text-[17px] font-bold text-ink lg:text-[14px]">{THEME_NAME[theme] ?? <>Same as <Device /></>}</span>} />
      <Row title="Storage used" right={<span className="text-[17px] font-bold text-ink tabular lg:text-[14px]">{usage != null ? `${(usage / 1024 / 1024).toFixed(1)} MB` : "Checking"}</span>} last />
      {label("Account")}
      <Row title="Name" sub={me.pendingDisplayName ? `“${me.pendingDisplayName}” is waiting for a check` : (me.displayName ?? undefined)} href="/me/name" />
      <Row title="Help and support" href="mailto:support@intelqa.app?subject=Help%20with%20IntelQA" last />
      <div className="pt-6">
        <Button
          kind="secondary"
          full
          loading={leaving}
          working="Signing out"
          onClick={async () => {
            setLeaving(true);
            await disablePush().catch(() => {});
            await signOut();
            router.replace("/welcome");
          }}
        >
          Sign out
        </Button>
      </div>
    </>
  );

  return (
    <Page width="wide">
      <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-[42px]">
        <div className="flex min-w-0 flex-col">{left}</div>
        <div className="flex min-w-0 flex-col lg:[&>span:first-child]:pt-0">{right}</div>
      </div>

      <Modal open={themeOpen} onClose={() => setThemeOpen(false)} label="Appearance">
        <strong className="font-display text-[28px] text-ink">Appearance</strong>
        <div className="flex flex-col" role="radiogroup" aria-label="Appearance">
          {(["system", "light", "dark"] as const).map((t, i) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={theme === t}
              onClick={() => {
                setTheme(t);
                applyTheme(t);
                setThemeOpen(false);
              }}
              className={`flex min-h-14 items-center gap-4 text-left text-[17px] font-bold text-ink ${i < 2 ? "border-b border-line" : ""}`}
            >
              <span className="flex-1">{THEME_NAME[t] ?? <>Same as <Device /></>}</span>
              {theme === t && <Icon name="check" size={22} />}
            </button>
          ))}
        </div>
      </Modal>
      <CoursesSheet open={coursesOpen} me={me} onClose={() => setCoursesOpen(false)} onSaved={setMe} />
    </Page>
  );
}

function BackButtonLink() {
  const router = useRouter();
  return (
    <button type="button" aria-label="Back" onClick={() => router.push("/me")} className="-ml-2.5 flex h-11 w-11 items-center justify-center rounded-xl text-ink hover:bg-raised">
      <Icon name="back" size={24} />
    </button>
  );
}

/** Push on this device, plus which kinds of message. At most one push a day. */
function NotificationSwitches() {
  const { me, setMe } = useAuth();
  const [perm, setPerm] = useState(() => pushPermission());
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    currentSubscription().then((s) => setSubscribed(!!s)).catch(() => setSubscribed(false));
  }, []);
  if (!me) return null;
  const on = perm === "granted" && !!subscribed;

  async function pref(key: string, body: { notifyStreak?: boolean; notifyPapers?: boolean; notifyDaily?: boolean }) {
    setSaving(key);
    setErr(null);
    try {
      setMe(await api<Me>("/me/profile", { method: "PATCH", body }));
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setSaving(null);
    }
  }

  const blocked =
    perm === "unsupported"
      ? isIOS()
        ? "On iPhone, add IntelQA to your home screen first (Share, then Add to Home Screen)."
        : "This browser cannot show notifications."
      : perm === "denied"
        ? "Blocked in your browser settings. Allow notifications for this site to turn them on."
        : undefined;

  return (
    <div className="flex flex-col [&>div]:border-b [&>div]:border-line [&>div:last-of-type]:border-0">
      <Switch
        on={on}
        label="All notifications"
        sub={blocked}
        saving={saving === "push"}
        disabled={!!blocked}
        onChange={async (v) => {
          setSaving("push");
          try {
            if (v) {
              const r = await enablePush();
              setPerm(pushPermission());
              setSubscribed(r === "on");
            } else {
              await disablePush();
              setSubscribed(false);
            }
          } finally {
            setSaving(null);
          }
        }}
      />
      <Switch on={me.notify.streak} label="Streak reminders" sub="8 pm, if you have not practised" saving={saving === "streak"} onChange={(v) => pref("streak", { notifyStreak: v })} />
      <Switch on={me.notify.daily ?? true} label="Daily pop quiz" sub="8 am" saving={saving === "daily"} onChange={(v) => pref("daily", { notifyDaily: v })} />
      <Switch on={me.notify.papers} label="New papers" saving={saving === "papers"} onChange={(v) => pref("papers", { notifyPapers: v })} />
      {err && <p className="pt-2 text-[14px] font-semibold text-bad-text" role="alert">{err}</p>}
    </div>
  );
}

type CatalogCourse = { id: string; code: string; title: string; papers: number; quizzes: number };

/** Your courses, with remove buttons, and a search to add more (a few at a time; the server holds the limit). */
function CoursesSheet({ open, me, onClose, onSaved }: { open: boolean; me: Me; onClose: () => void; onSaved: (m: Me) => void }) {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const searching = query.length >= 2;
  const { data: levelList } = useApi<{ courses: CatalogCourse[] }>(open && !searching && me.institution ? `/catalog/courses?institutionId=${me.institution.id}` : null);
  const { data: found, loading } = useApi<{ courses: CatalogCourse[] }>(open && searching ? `/catalog/search-courses?q=${encodeURIComponent(query)}` : null);
  const mine = new Set(me.courses.map((c) => c.id));
  const results = (searching ? found?.courses : levelList?.courses)?.filter((c) => !mine.has(c.id));
  const max = me.addedCourses?.max ?? 3;
  const left = Math.max(0, max - (me.addedCourses?.used ?? 0));

  async function run(id: string, call: () => Promise<Me>) {
    setBusy(id);
    setErr(null);
    try {
      onSaved(await call());
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal open={open} onClose={onClose} label="Courses">
      <strong className="font-display text-[28px] text-ink">Your courses</strong>
      <div className="flex flex-col gap-1.5">
        {me.courses.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-[14px] border-[1.5px] border-line px-3 py-2.5">
            <span className="flex flex-1 flex-col">
              <span className="text-[15px] font-bold">{c.code}{c.added && <span className="ml-2 rounded-[8px] bg-sky px-1.5 py-0.5 text-[12px] font-bold text-navy">Added</span>}</span>
              <span className="text-xs text-ink2">{c.title}</span>
            </span>
            {me.courses.length > 1 && (
              <button aria-label={`Remove ${c.code}`} disabled={!!busy} onClick={() => run(c.id, () => api<Me>(`/me/courses/${c.id}`, { method: "DELETE" }))} className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-raised disabled:opacity-40">
                <Icon name="close" size={16} color="var(--ink3)" />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1 pt-2">
        <strong className="text-[15px]">Add a course</strong>
        <span className="text-xs text-ink3">
          {left > 0
            ? `You can add ${left} more course${left === 1 ? "" : "s"} from anywhere in your school.`
            : `You've added ${max} courses. Remove one you added to make room for another.`}
        </span>
      </div>
      <label className="flex h-12 items-center gap-2.5 rounded-[14px] border-2 border-line bg-surface px-3.5 focus-within:border-ink">
        <Icon name="search" size={18} color="var(--ink3)" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by code or title, e.g. ZLY 103" className="flex-1 bg-transparent text-[15px] outline-none" />
        {q && <button aria-label="Clear" onClick={() => setQ("")}><Icon name="close" size={16} color="var(--ink3)" /></button>}
      </label>
      {err && <span role="alert" className="text-[13px] text-bad-text">{err}</span>}
      <div className="flex flex-col gap-1.5">
        {!searching && results?.length ? <span className="label">At your level</span> : null}
        {results?.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-[14px] border-[1.5px] border-line px-3 py-2.5">
            <span className="flex flex-1 flex-col">
              <span className="text-[15px] font-bold">{c.code}</span>
              <span className="text-xs text-ink2">{c.title}</span>
              {contentLine(c) && <span className="text-[11px] text-ink3">{contentLine(c)}</span>}
            </span>
            <Button kind="sky" size="sm" icon="plus" disabled={left === 0 || (!!busy && busy !== c.id)} loading={busy === c.id} onClick={() => run(c.id, () => api<Me>("/me/courses", { method: "POST", body: { courseId: c.id } }))}>
              Add
            </Button>
          </div>
        ))}
        {searching && !loading && found && !results?.length && <span className="py-2 text-sm text-ink2">No other courses match “{query}”.</span>}
      </div>
      <Button full onClick={onClose}>Done</Button>
    </Modal>
  );
}
