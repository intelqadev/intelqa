"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { Gate } from "@/components/gate";
import { NoAccess } from "@/components/admin/door";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/kit";
import { Icon, type Glyph } from "@/components/ui/icon";
import { siteUrl } from "@/lib/hosts";

/** Counts for the sidebar badges. `notes` and `moderation` are newer and may be missing. */
type Dash = { waiting: { inReview: number; failed: number; reports: number; notes?: number; moderation?: number }; bookings?: number };

type Item = { href: string; name: string; glyph: Glyph; match: (path: string, q: URLSearchParams) => boolean; count?: (d: Dash) => number };

const MAIN: Item[] = [
  { href: "/admin", name: "Dashboard", glyph: "layout", match: (p) => p === "/admin" },
  { href: "/admin/uploads", name: "Uploads", glyph: "download", match: (p) => p.startsWith("/admin/uploads"), count: (d) => d.waiting.failed },
  {
    href: "/admin/review",
    name: "Review queue",
    glyph: "paper",
    match: (p) => p.startsWith("/admin/review"),
    count: (d) => d.waiting.inReview + (d.waiting.notes ?? 0),
  },
  { href: "/admin/bank", name: "Question bank", glyph: "list", match: (p) => p.startsWith("/admin/bank") },
  { href: "/admin/quizzes", name: "Quizzes", glyph: "zap", match: (p) => p.startsWith("/admin/quizzes") },
  { href: "/admin/cards", name: "Flashcards", glyph: "cards", match: (p) => p.startsWith("/admin/cards") },
  { href: "/admin/reports", name: "Reports", glyph: "report", match: (p) => p.startsWith("/admin/reports"), count: (d) => d.waiting.reports },
  { href: "/admin/analytics", name: "Analytics", glyph: "board", match: (p) => p.startsWith("/admin/analytics") },
];

const SUPER: Item[] = [
  { href: "/admin/students", name: "Students", glyph: "profile", match: (p) => p.startsWith("/admin/students") },
  { href: "/admin/partners", name: "Partners", glyph: "users", match: (p) => p.startsWith("/admin/partners") },
  { href: "/admin/bookings", name: "Bookings", glyph: "calendar", match: (p) => p.startsWith("/admin/bookings"), count: (d) => d.bookings ?? 0 },
  { href: "/admin/discounts", name: "Discounts", glyph: "award", match: (p) => p.startsWith("/admin/discounts") },
  { href: "/admin/premium", name: "Premium", glyph: "gem", match: (p) => p.startsWith("/admin/premium") },
  { href: "/admin/catalogue", name: "Catalogue", glyph: "home2", match: (p) => p.startsWith("/admin/catalogue") },
  { href: "/admin/admins", name: "Admins", glyph: "sliders", match: (p) => p.startsWith("/admin/admins") },
  { href: "/admin/moderation", name: "Moderation", glyph: "flag", match: (p) => p.startsWith("/admin/moderation"), count: (d) => d.waiting.moderation ?? 0 },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  // The sign-in page sits under /admin but must be reachable signed out.
  const path = usePathname();
  const { status, me } = useAuth();
  if (path === "/admin/sign-in") return <>{children}</>;
  if (status === "signedIn" && me?.role === "student") return <NoAccess />;
  return (
    <Gate need="admin">
      <Suspense>
        <Shell>{children}</Shell>
      </Suspense>
    </Gate>
  );
}

/**
 * K3 shell: a fixed sidebar on desktop (logo, the work sections, then the super admin group, and
 * who is signed in at the bottom). On phones the same sidebar slides in from a burger.
 */
function Shell({ children }: { children: ReactNode }) {
  const { me, signOut } = useAuth();
  const path = usePathname();
  const q = useSearchParams();
  const { data: dash } = useApi<Dash>("/admin/dashboard");
  const sup = me?.role === "super_admin";
  // New website bookings, counted for the badge (super admins only).
  const { data: newBookings } = useApi<{ rows: unknown[] }>(sup ? "/admin/bookings?status=new" : null);
  const data = dash && { ...dash, bookings: newBookings?.rows.length ?? 0 };
  // The phone menu remembers the path it was opened on, so it closes itself on navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const menuOpen = openOn === path;
  const current = [...MAIN, ...(sup ? SUPER : [])].find((n) => n.match(path, q));

  const link = (n: Item) => {
    const on = current === n;
    const count = data && n.count ? n.count(data) : 0;
    return (
      <li key={n.href}>
        <Link
          href={n.href}
          onClick={() => setOpenOn(null)}
          aria-current={on ? "page" : undefined}
          className={`flex h-11 items-center gap-3.5 rounded-[12px] px-3 text-[15px] transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink ${on ? "bg-sky font-bold text-navy" : "text-ink hover:bg-raised"}`}
        >
          <Icon name={n.glyph} size={20} />
          <span className="flex-1 truncate">{n.name}</span>
          {count > 0 && (
            <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-[7px] bg-chip px-1.5 text-[12px] font-bold text-on-chip tabular" aria-label={`${count} waiting`}>
              {count}
            </span>
          )}
        </Link>
      </li>
    );
  };

  const name = me?.displayName ?? [me?.firstName, me?.surname].filter(Boolean).join(" ") ?? me?.email ?? "";
  const sidebar = (
    <div className="flex h-full flex-col px-3.5 pt-6 pb-5">
      <Link href="/admin" className="mb-4 flex items-center gap-3 px-3" onClick={() => setOpenOn(null)}>
        <Logo size={26} />
        <span className="text-[14px] font-bold text-ink">Admin</span>
      </Link>
      <nav aria-label="Admin" className="flex flex-1 flex-col overflow-y-auto">
        <ul className="flex flex-col gap-0.5">{MAIN.map(link)}</ul>
        {sup && (
          <>
            <span className="px-3 pt-4 pb-1.5 text-[13px] font-bold text-ink2">Super admin</span>
            <ul className="flex flex-col gap-0.5">{SUPER.map(link)}</ul>
          </>
        )}
        <a href={siteUrl("/")} className="mt-4 flex h-11 items-center rounded-[12px] px-3 text-[14px] font-semibold text-ink2 hover:bg-raised">IntelQA website</a>
      </nav>
      <div className="mt-4 flex items-center gap-3 px-2">
        <Avatar name={name || "?"} size={40} me />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-bold">{name}</span>
          <span className="text-[13px] text-ink2">{sup ? "Super admin" : "Content admin"}</span>
        </div>
        <button onClick={signOut} aria-label="Sign out" className="flex h-11 w-11 items-center justify-center rounded-full text-ink2 hover:bg-raised hover:text-ink">
          <Icon name="logout" size={18} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      <aside className="sticky top-0 hidden h-dvh w-[256px] flex-none border-r border-line lg:block">{sidebar}</aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones and tablets: a slim bar with the burger; the sidebar slides in over the page. */}
        <div className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg px-2 lg:hidden">
          <button onClick={() => setOpenOn(path)} aria-label="Open menu" aria-expanded={menuOpen} className="flex h-11 w-11 items-center justify-center rounded-[12px] hover:bg-raised">
            <Icon name="list" size={22} />
          </button>
          <Link href="/admin" className="flex items-center gap-2">
            <Logo size={20} />
            <span className="text-[13px] font-bold">Admin</span>
          </Link>
          {current && <span className="ml-auto truncate pr-3 text-[14px] text-ink2">{current.name}</span>}
        </div>

        <div key={path} className="page-in mx-auto flex w-full max-w-[1184px] min-w-0 flex-1 flex-col">{children}</div>
      </div>

      {menuOpen && <Drawer onClose={() => setOpenOn(null)}>{sidebar}</Drawer>}
    </div>
  );
}

/** Slide-out sidebar over a scrim on phones; Escape or a tap outside closes it. */
function Drawer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal aria-label="Admin menu">
      <div className="side-in-left h-full w-[84%] max-w-[300px] bg-bg shadow-card">{children}</div>
      <button className="flex-1 bg-scrim" aria-label="Close menu" onClick={onClose} />
    </div>
  );
}
