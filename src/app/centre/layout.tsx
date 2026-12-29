"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { setNext } from "@/lib/next-url";
import { Logo } from "@/components/ui/logo";
import { Icon, type Glyph } from "@/components/ui/icon";
import { Banner, EmptyState, Sheet, Skeleton } from "@/components/ui/kit";
import { ButtonLink } from "@/components/ui/button";
import { CentreProvider } from "@/components/partner/centre";
import { LoadError } from "@/components/partner/bits";
import type { Overview } from "@/components/partner/types";
import { siteUrl } from "@/lib/hosts";

const NAV: { href: string; name: string; glyph: Glyph; match: RegExp; owner?: boolean }[] = [
  { href: "/centre", name: "Overview", glyph: "grid", match: /^\/centre\/?$/ },
  { href: "/centre/students", name: "Students", glyph: "profile", match: /^\/centre\/students\/?$/ },
  { href: "/centre/scorecards", name: "Scorecards", glyph: "award", match: /^\/centre\/(scorecards|students\/.+)/ },
  { href: "/centre/earnings", name: "Earnings", glyph: "gem", match: /^\/centre\/earnings/, owner: true },
  { href: "/centre/notes", name: "Notes", glyph: "cards", match: /^\/centre\/notes/ },
  { href: "/centre/share", name: "Share link", glyph: "share", match: /^\/centre\/share/, owner: true },
  { href: "/centre/staff", name: "Staff", glyph: "users", match: /^\/centre\/staff/, owner: true },
  { href: "/centre/bank", name: "Bank account", glyph: "sliders", match: /^\/centre\/bank/, owner: true },
  { href: "/centre/profile", name: "Centre profile", glyph: "home2", match: /^\/centre\/profile/, owner: true },
];

/**
 * The tutorial centre dashboard at /centre (T10–T22). Desktop: a white sidebar
 * with the sections and who is signed in. Phones: the logo and a menu button (T22).
 * Only members of a centre get in; anyone else sees a plain "this page is for tutorial centres".
 */
export default function CentreLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <CentreLayoutContent>{children}</CentreLayoutContent>
    </Suspense>
  );
}

function CentreLayoutContent({ children }: { children: ReactNode }) {
  const { status, me } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const ready = status === "signedIn" && !!me;
  const ov = useApi<Overview>(ready ? "/partner/overview" : null);

  useEffect(() => {
    if (status === "signedOut") {
      setNext(path);
      router.replace("/sign-in");
    }
  }, [status, path, router]);

  if (!ready || (ov.loading && !ov.data)) return <ShellSkeleton />;

  const denied = ov.error && (ov.error.status === 403 || ov.error.status === 404);
  if (denied || ov.data?.partner.kind === "ambassador") {
    const amb = ov.data?.partner.kind === "ambassador";
    return (
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-center justify-center gap-6 px-6 pb-10">
        <Logo size={30} />
        <EmptyState glyph="building" title="This page is for tutorial centres">
          {amb
            ? "You're an ambassador. Your link, your people and your notes are under Me in the app."
            : "It shows a centre's students, scorecards and earnings. If your centre has been invited, open the setup link IntelQA sent you."}
        </EmptyState>
        <div className="flex w-full flex-col gap-2">
          <ButtonLink href={amb ? "/me/ambassador" : "/home"} full>{amb ? "Open my ambassador page" : "Go to the app"}</ButtonLink>
          <ButtonLink href="mailto:support@intelqa.app?subject=Tutorial%20centre" external kind="quiet" full>Message IntelQA</ButtonLink>
        </div>
      </div>
    );
  }

  if (!ov.data) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-[560px] flex-col justify-center gap-4 px-6">
        <Logo size={30} />
        <LoadError error={ov.error} onRetry={ov.reload} what="your centre" />
      </div>
    );
  }

  const owner = ov.data.me.role === "owner";
  return (
    <CentreProvider value={{ overview: ov.data, reload: ov.reload, owner }}>
      <Shell overview={ov.data} owner={owner} name={me.displayName ?? me.email ?? ""} initials={me.initials}>
        {children}
      </Shell>
    </CentreProvider>
  );
}

function Shell({ overview, owner, name, initials, children }: { overview: Overview; owner: boolean; name: string; initials: string; children: ReactNode }) {
  const path = usePathname();
  const [menuOn, setMenuOn] = useState<string | null>(null);
  const items = NAV.filter((n) => owner || !n.owner);
  const paused = overview.partner.status === "paused";

  const nav = (onPick?: () => void) => (
    <nav aria-label="Centre" className="flex flex-col gap-1">
      {items.map((n) => {
        const on = n.match.test(path);
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={onPick}
            aria-current={on ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] transition-colors duration-[120ms] ${on ? "bg-sky font-bold text-navy" : "text-ink hover:bg-raised"}`}
          >
            <Icon name={n.glyph} size={20} />
            {n.name}
          </Link>
        );
      })}
      <a href={siteUrl("/")} className="mt-3 flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] font-semibold text-ink2 hover:bg-raised">IntelQA website</a>
    </nav>
  );

  const who = (
    <div className="flex items-center gap-3">
      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-sky text-[13px] font-bold text-navy" aria-hidden>{initials}</span>
      <span className="flex min-w-0 flex-col">
        <strong className="truncate text-[13px]">{name}</strong>
        <span className="text-[12px] leading-snug text-ink2">{owner ? "Owner" : "Tutor"}, {overview.partner.name}</span>
      </span>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      <aside className="sticky top-0 hidden h-dvh w-[196px] flex-none flex-col border-r border-line px-3 pt-6 pb-6 lg:flex print:hidden">
        <Link href="/centre" className="px-2 pb-5" aria-label="Overview">
          <Logo size={26} />
        </Link>
        {nav()}
        <div className="mt-auto px-2">{who}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* T22: phones get the logo and a menu instead of the sidebar. */}
        <header className="flex h-16 items-center justify-between px-5 lg:hidden print:hidden" style={{ marginTop: "env(safe-area-inset-top)" }}>
          <Link href="/centre" aria-label="Overview">
            <Logo size={30} />
          </Link>
          <button type="button" onClick={() => setMenuOn(path)} aria-label="Menu" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised">
            <Icon name="more" size={24} weight={3} />
          </button>
        </header>
        <Sheet open={menuOn === path} onClose={() => setMenuOn(null)} label="Centre menu">
          {nav(() => setMenuOn(null))}
          <div className="border-t border-line pt-4">{who}</div>
        </Sheet>

        <main key={path} className="page-in mx-auto flex w-full max-w-[920px] min-w-0 flex-1 flex-col gap-5 px-5 pt-1 pb-12 lg:px-8 lg:pt-7">
          {paused && (
            <Banner tone="warn" icon="report" title="Your partnership is paused">
              Your link no longer adds new students. Students you already brought carry on as normal. Write to us if this is a mistake.
            </Banner>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" aria-busy>
      <aside className="hidden w-[196px] flex-none flex-col gap-3 border-r border-line px-5 pt-7 lg:flex">
        <Skeleton className="mb-4 h-7 w-28" />
        {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-5 w-32" />)}
      </aside>
      <div className="flex flex-1 flex-col gap-5 px-5 pt-7 lg:px-8">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[72px] rounded-[18px]" />)}
        </div>
        <Skeleton className="h-48 rounded-[24px]" />
      </div>
    </div>
  );
}

