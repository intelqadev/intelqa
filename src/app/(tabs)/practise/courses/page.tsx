"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, type ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import type { Me } from "@/lib/types";
import { Banner, Skeleton } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { CourseTile } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { BackBar, StatePage, coursesWord, type MeMore } from "@/components/practice/ui";

type Found = { id: string; code: string; title: string; papers: number; quizzes: number };

export default function CoursesRoute() {
  return (
    <Suspense>
      <Courses />
    </Suspense>
  );
}

/** D12: tick what you take. Up to three can come from outside your department; keep at least one. */
function Courses() {
  const { me, setMe } = useAuth();
  const router = useRouter();
  const online = useOnline();
  const find = useSearchParams().get("find") === "1";
  const word = coursesWord((me as MeMore | null)?.path);
  const [keep, setKeep] = useState<Record<string, boolean>>({});
  const [add, setAdd] = useState<Record<string, Found>>({});
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const searching = query.length >= 2;
  const found = useApi<{ courses: Found[] }>(searching && online ? `/catalog/search-courses?q=${encodeURIComponent(query)}` : null);

  if (!me) return <div className="flex flex-col gap-4 px-6 pt-20"><Skeleton className="h-10 w-2/3" /><Skeleton className="h-40" /></div>;
  if (!online) {
    return (
      <StatePage head={<div className="px-0"><BackBar title={`Your ${word}`} /></div>} glyph="offline" title="No network">
        Adding and removing {word} needs data. Your saved {word} still work.
      </StatePage>
    );
  }

  const mine = me.courses;
  const kept = (id: string) => keep[id] ?? true;
  const removing = mine.filter((c) => !kept(c.id));
  const adding = Object.values(add);
  const max = me.addedCourses?.max ?? 3;
  const freed = removing.filter((c) => c.added).length;
  const room = Math.max(0, max - (me.addedCourses?.used ?? 0) + freed - adding.length);
  const total = mine.length - removing.length + adding.length;
  const results = (found.data?.courses ?? []).filter((c) => !mine.some((m) => m.id === c.id));
  const changed = removing.length > 0 || adding.length > 0;

  async function save() {
    if (total < 1) return setErr(`Keep at least one ${word.slice(0, -1)}.`);
    setBusy(true);
    setErr(null);
    try {
      let latest: Me | null = null;
      const drop = async () => {
        for (const c of removing) latest = await api<Me>(`/me/courses/${c.id}`, { method: "DELETE" });
      };
      // Dropping first frees slots for added courses, unless that would leave none at all.
      const dropFirst = removing.length < mine.length;
      if (dropFirst) await drop();
      for (const c of adding) latest = await api<Me>("/me/courses", { method: "POST", body: { courseId: c.id } });
      if (!dropFirst) await drop();
      if (latest) setMe(latest);
      router.push("/practise");
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  const row = (c: { id: string; code: string; title: string }, on: boolean, toggle: () => void, disabled?: boolean) => (
    <button
      key={c.id}
      type="button"
      role="checkbox"
      aria-checked={on}
      disabled={disabled}
      onClick={toggle}
      className="flex w-full items-center gap-4 py-3.5 text-left disabled:opacity-50"
    >
      <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-[8px] transition-colors duration-[120ms] ${on ? "bg-ink text-bg" : "border-[1.5px] border-line bg-surface"}`} aria-hidden>
        {on && <Icon name="check" size={16} weight={2.6} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[18px] font-bold">{c.code}</span>
        <span className="truncate text-[15px] text-ink3">{c.title}</span>
      </span>
      <CourseTile code={c.code} size={52} tone={on ? undefined : "bg-raised"} />
    </button>
  );

  const saveButton = (
    <Button full loading={busy} working="Saving" disabled={!changed} onClick={save}>Save {word}</Button>
  );

  return (
    <div className="flex flex-1 flex-col px-6 pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12 lg:px-0">
      <div className="flex min-w-0 flex-col">
        <BackBar title={`Your ${word}`} href="/practise" />
        <h1 className="font-display text-[38px] leading-tight lg:text-[36px]">Add or remove</h1>
        <p className="pt-1 pb-3 text-[17px] leading-snug text-ink3">Add up to {max} from anywhere in your school. Keep at least one.</p>
        <div className="divide-y divide-line">
          {mine.map((c) => row(c, kept(c.id), () => setKeep((k) => ({ ...k, [c.id]: !kept(c.id) }))))}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-3 pt-4 lg:pt-0">
        <label className="flex h-[60px] items-center gap-3 rounded-[16px] border-[1.5px] border-line bg-surface px-4 focus-within:border-ink focus-within:border-2">
          <Icon name="zoom" size={22} color="var(--ink2)" />
          <input
            value={q}
            autoFocus={find}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by code or name"
            aria-label={`Search ${word}`}
            className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink4"
          />
          {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-raised"><Icon name="close" size={18} /></button>}
        </label>
        {searching && found.loading && !found.data && <div className="flex flex-col gap-3 py-2"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>}
        {searching && found.error && !found.data && (
          <Banner tone="bad" icon="alert" action={<button type="button" className="font-bold" onClick={found.reload}>Retry</button>}>The search did not work. Try again.</Banner>
        )}
        {searching && found.data && !results.length && <p className="py-2 text-[15px] text-ink3">Nothing else matches &ldquo;{query}&rdquo;.</p>}
        {(results.length > 0 || adding.length > 0) && (
          <div className="divide-y divide-line">
            {adding.filter((a) => !results.some((r) => r.id === a.id)).map((c) => row(c, true, () => setAdd((a) => without(a, c.id))))}
            {results.map((c) => {
              const on = !!add[c.id];
              return row(c, on, () => setAdd((a) => {
                if (on) {
                  return without(a, c.id);
                }
                return { ...a, [c.id]: c };
              }), !on && room === 0);
            })}
          </div>
        )}
        {room === 0 && searching && <p className="text-[14px] text-ink3">You have added {max}. Untick one you added to make room.</p>}
        {err && <Banner tone="bad" icon="alert">{err}</Banner>}
        <div className="mt-auto pt-6 lg:mt-2 lg:pt-0">{saveButton}</div>
      </div>
    </div>
  );
}

/** A copy of the picked map without one course. */
function without<T>(map: Record<string, T>, id: string) {
  const next = { ...map };
  delete next[id];
  return next;
}
