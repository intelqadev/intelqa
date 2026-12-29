"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui/icon";
import { LINKS, NAV, navActive } from "./content";

/** The phone (and small laptop) menu: a sheet from the top with every tab and app entry points. */
export function SiteMenu({ current }: { current?: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [group, setGroup] = useState<number | null>(() => {
    const i = NAV.findIndex((e) => e.items && navActive(e, current));
    return i >= 0 ? i : null;
  });

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      } else if (e.key === "Tab") {
        const focusable = Array.from(panel.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? []).filter(
          (element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden",
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && (document.activeElement === first || !panel.current?.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !panel.current?.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label="Open menu"
        className="flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors duration-300 hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
      >
        <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden style={{ fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" }}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      {open && (
        <div
          className="s-menu fixed inset-0 z-[60] bg-scrim backdrop-blur-[2px]"
          onClick={() => {
            setOpen(false);
            button.current?.focus();
          }}
          role="presentation"
          data-lenis-prevent
        >
          <div
            ref={panel}
            id="site-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            onClick={(e) => e.stopPropagation()}
            className="s-menu-panel mx-3 mt-3 flex max-h-[calc(100dvh-24px)] flex-col gap-1 overflow-y-auto rounded-[28px] bg-bg px-4 pt-2 pb-5 shadow-[0_30px_80px_-30px_rgba(12,41,71,.6)]"
            style={{ marginTop: "calc(10px + env(safe-area-inset-top))" }}
          >
            <div className="flex h-14 items-center justify-between pl-3">
              <span className="text-[15px] font-bold text-ink3">Menu</span>
              <button
                ref={closeButton}
                type="button"
                onClick={() => {
                  setOpen(false);
                  button.current?.focus();
                }}
                aria-label="Close menu"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-raised text-ink hover:bg-raised2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
              >
                <Icon name="close" size={22} />
              </button>
            </div>
            <nav aria-label="Site">
              <ul className="flex flex-col">
                {NAV.map((e, i) => {
                  const on = navActive(e, current);
                  const row = `flex min-h-[56px] w-full items-center justify-between rounded-[16px] px-3 text-[24px] font-bold tracking-[-0.03em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink text-ink hover:bg-raised`;
                  if (!e.items) {
                    return (
                      <li key={e.label} style={{ "--i": i } as CSSProperties}>
                        <a href={e.href} aria-current={on ? "page" : undefined} className={`${row} ${on ? "!bg-sky !text-navy" : ""}`}>
                          {e.label}
                          <Icon name="arrowR" size={20} />
                        </a>
                      </li>
                    );
                  }
                  const isOpen = group === i;
                  const pid = `site-menu-group-${i}`;
                  return (
                    <li key={e.label} style={{ "--i": i } as CSSProperties}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={pid}
                        onClick={() => setGroup(isOpen ? null : i)}
                        className={row}
                      >
                        <span className="flex items-center gap-2.5">
                          {e.label}
                          {on && <span className="h-2 w-2 rounded-full bg-coral" aria-label="(this section)" />}
                        </span>
                        <span className={`flex transition-transform duration-500 ${isOpen ? "rotate-180" : ""}`} style={{ transitionTimingFunction: "cubic-bezier(0.16,1,0.3,1)" }}>
                          <Icon name="chevD" size={20} />
                        </span>
                      </button>
                      <div id={pid} className="s-acc-panel" data-open={isOpen || undefined}>
                        <div>
                          <ul className="flex flex-col gap-0.5 pt-1 pb-3 pl-2">
                            {e.items.map((it) => (
                              <li key={it.path}>
                                <a
                                  href={it.href}
                                  onClick={() => setOpen(false)}
                                  aria-current={it.path === current ? "page" : undefined}
                                  className={`flex items-center gap-3 rounded-[14px] px-2.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${it.path === current ? "bg-sky-tint" : "hover:bg-raised"}`}
                                >
                                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[12px] bg-sky text-navy">
                                    <Icon name={it.glyph} size={19} />
                                  </span>
                                  <span className="flex min-w-0 flex-col">
                                    <strong className="text-[16px] font-bold text-ink">{it.label}</strong>
                                    <span className="text-[13.5px] leading-snug text-ink3">{it.desc}</span>
                                  </span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="grid grid-cols-2 gap-3 pt-4">
              <a href={LINKS.signIn} className="inline-flex h-[52px] items-center justify-center rounded-full border-[1.5px] border-line text-[16px] font-bold text-ink hover:bg-raised">
                Sign in
              </a>
              <a href={LINKS.start} className="inline-flex h-[52px] items-center justify-center rounded-full bg-accent text-[16px] font-bold text-on-accent hover:bg-accent-hover">
                Get started
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
