"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { NAV, navActive, type NavEntry } from "./content";

/*
 * The desktop header's four entries. Menus open on hover (after a short intent delay so passing the
 * pointer over them does nothing), on click, and from the keyboard: Enter/Space or ↓ opens and moves
 * into the menu, ↑/↓ move between links, Escape closes and returns focus to the button, Tab out closes.
 */

const OPEN_DELAY = 90;
const CLOSE_DELAY = 180;
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink";

function Menu({ entry, current, open, setOpen }: { entry: NavEntry; current?: string; open: boolean; setOpen: (o: boolean) => void }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const active = navActive(entry, current);

  const later = (o: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(o), o ? OPEN_DELAY : CLOSE_DELAY);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const links = () => Array.from(panel.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []);
  const move = (by: number) => {
    const l = links();
    const i = l.indexOf(document.activeElement as HTMLAnchorElement);
    l[(i + by + l.length) % l.length]?.focus();
  };

  return (
    <li
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && later(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && later(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          setOpen(false);
          button.current?.focus();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          if (!open) setOpen(true);
          requestAnimationFrame(() => (document.activeElement === button.current ? links()[0]?.focus() : move(1)));
        } else if (e.key === "ArrowUp" && open) {
          e.preventDefault();
          move(-1);
        }
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        data-active={active || undefined}
        onClick={() => {
          window.clearTimeout(timer.current);
          setOpen(!open);
        }}
        className={`s-navlink gap-1 ${focus}`}
      >
        {entry.label}
        <span className="s-nav-chev flex" aria-hidden>
          <Icon name="chevD" size={15} weight={2.4} />
        </span>
      </button>
      <div ref={panel} id={id} className="s-dropdown" data-open={open || undefined}>
        <ul className="flex flex-col gap-0.5">
          {entry.items?.map((it) => (
            <li key={it.path}>
              <a href={it.href} aria-current={it.path === current ? "page" : undefined} className={`s-dd-item ${focus}`} onClick={() => setOpen(false)}>
                <span className="s-chip s-dd-icon flex h-10 w-10 flex-none items-center justify-center rounded-[12px] bg-sky text-navy">
                  <Icon name={it.glyph} size={19} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <strong className="text-[15px] font-bold text-ink">{it.label}</strong>
                  <span className="text-[13.5px] leading-snug text-ink3">{it.desc}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

export function SiteNav({ current }: { current?: string }) {
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element).closest?.(".s-navgroups")) setOpen(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <nav aria-label="Site" className="s-navgroups hidden lg:block">
      <ul className="flex items-center gap-0.5">
        {NAV.map((e, i) =>
          e.items ? (
            <Menu key={e.label} entry={e} current={current} open={open === i} setOpen={(o) => setOpen((cur) => (o ? i : cur === i ? null : cur))} />
          ) : (
            <li key={e.label}>
              <a href={e.href} aria-current={e.path === current ? "page" : undefined} className={`s-navlink ${focus}`}>
                {e.label}
              </a>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
