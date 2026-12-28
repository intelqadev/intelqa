"use client";
import { useEffect } from "react";
import { LOADER_MS } from "./loader-config";

/*
 * The site's one piece of motion JavaScript. Pages stay server-rendered; this reads data attributes:
 *   data-reveal        fades/rises in once, when scrolled into view (hidden only after this runs,
 *                      so without JavaScript everything simply shows)
 *   data-live          gets .is-live while on screen, so looping demos only run when seen
 *   data-progress      gets --p (0 → 1) as it scrolls: "view" across the viewport, "pin" across a
 *                      sticky stretch; with data-steps="3" it also gets data-step="0|1|2"
 *   data-count         counts up to its number when it comes into view
 *   data-clock         counts down mm:ss, one second at a time, while on screen
 *   data-tilt          leans toward the pointer and drifts with scroll (the phone fan)
 * Smooth wheel scrolling (Lenis) loads only on mouse/trackpad devices, and only on this site.
 * Everything here is off when the visitor asks for reduced motion.
 */

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const expoOut = (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

export function SiteMotion() {
  useEffect(() => {
    const html = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanups: (() => void)[] = [];
    const vh = () => window.innerHeight;

    /* ── Reveal on scroll ── */
    const reveal = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    for (const el of reveal) {
      const r = el.getBoundingClientRect();
      if (r.top < vh() && r.bottom > 0) el.classList.add("is-in", "is-now");
    }
    html.classList.add("s-ready");
    const revealIO = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            revealIO.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -5% 0px" },
    );
    for (const el of reveal) if (!el.classList.contains("is-in")) revealIO.observe(el);
    cleanups.push(() => revealIO.disconnect());

    /* ── Count up ── */
    const fmt = (el: HTMLElement, n: number) => {
      const prefix = el.dataset.prefix ?? "";
      el.textContent = prefix + Math.round(n).toLocaleString("en-NG");
    };
    const counts = Array.from(document.querySelectorAll<HTMLElement>("[data-count]"));
    if (!reduce) {
      const countIO = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            countIO.unobserve(e.target);
            const el = e.target as HTMLElement;
            const to = Number(el.dataset.count);
            const start = performance.now();
            const dur = 1600;
            const step = (now: number) => {
              const t = clamp((now - start) / dur);
              fmt(el, to * expoOut(t));
              if (t < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          }
        },
        { rootMargin: "0px 0px -15% 0px" },
      );
      for (const el of counts) {
        const r = el.getBoundingClientRect();
        if (r.top > vh() || r.bottom < 0) {
          fmt(el, 0);
          countIO.observe(el);
        }
      }
      cleanups.push(() => countIO.disconnect());
    }

    /* ── Live (looping demos and clocks run only on screen) ── */
    const clocks = new Map<HTMLElement, number>();
    const liveIO = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.classList.toggle("is-live", e.isIntersecting);
    });
    document.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => liveIO.observe(el));
    cleanups.push(() => liveIO.disconnect());
    document.querySelectorAll<HTMLElement>("[data-clock]").forEach((el) => clocks.set(el, Number(el.dataset.clock)));
    if (!reduce && clocks.size) {
      const tick = window.setInterval(() => {
        clocks.forEach((left, el) => {
          if (!el.closest(".is-live")) return;
          const next = left <= 1 ? Number(el.dataset.clock) : left - 1;
          clocks.set(el, next);
          el.textContent = `${String(Math.floor(next / 60)).padStart(2, "0")}:${String(next % 60).padStart(2, "0")}`;
        });
      }, 1000);
      cleanups.push(() => window.clearInterval(tick));
    }

    /* ── Scroll progress, the header state and the phone fan ── */
    const progress = Array.from(document.querySelectorAll<HTMLElement>("[data-progress]"));
    const tilts = Array.from(document.querySelectorAll<HTMLElement>("[data-tilt]"));
    const near = new Set<HTMLElement>();
    const nearIO = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) near.add(e.target as HTMLElement);
          else near.delete(e.target as HTMLElement);
        }
        schedule();
      },
      { rootMargin: "20% 0px 20% 0px" },
    );
    [...progress, ...tilts].forEach((el) => nearIO.observe(el));
    cleanups.push(() => nearIO.disconnect());

    const pointer = { x: 0.5, y: 0.5 };
    const tiltNow = new Map<HTMLElement, { x: number; y: number }>();
    let frame = 0;

    function update() {
      frame = 0;
      html.toggleAttribute("data-s-scrolled", window.scrollY > 24);
      const h = vh();
      let again = false;
      for (const el of progress) {
        if (!near.has(el)) continue;
        const r = el.getBoundingClientRect();
        const mode = el.dataset.progress;
        const p = mode === "pin" ? clamp(-r.top / Math.max(1, r.height - h)) : clamp((h - r.top) / (h + r.height));
        el.style.setProperty("--p", p.toFixed(4));
        const steps = Number(el.dataset.steps);
        if (steps) {
          const s = String(Math.min(steps - 1, Math.floor(p * steps * 0.999)));
          if (el.dataset.step !== s) el.dataset.step = s;
        }
      }
      if (!reduce) {
        for (const el of tilts) {
          if (!near.has(el)) continue;
          const r = el.getBoundingClientRect();
          const p = clamp((h - r.top) / (h + r.height));
          const target = { y: (pointer.x - 0.5) * 10 + (0.5 - p) * 12, x: (pointer.y - 0.5) * -5 };
          const cur = tiltNow.get(el) ?? { x: 0, y: 0 };
          cur.x += (target.x - cur.x) * 0.08;
          cur.y += (target.y - cur.y) * 0.08;
          tiltNow.set(el, cur);
          el.style.transform = `rotateX(${cur.x.toFixed(3)}deg) rotateY(${cur.y.toFixed(3)}deg)`;
          if (Math.abs(target.x - cur.x) > 0.01 || Math.abs(target.y - cur.y) > 0.01) again = true;
        }
      }
      if (again) schedule();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX / window.innerWidth;
      pointer.y = e.clientY / window.innerHeight;
      if (tilts.some((t) => near.has(t))) schedule();
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pointermove", onPointer, { passive: true });
    cleanups.push(() => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointermove", onPointer);
      cancelAnimationFrame(frame);
    });
    update();

    /* ── Smooth wheel scrolling on desktop, started once the loader has gone ── */
    let lenis: { destroy(): void; start(): void; stop(): void } | null = null;
    let cancelled = false;
    if (!reduce && window.matchMedia("(pointer: fine)").matches) {
      import("lenis").then(({ default: Lenis }) => {
        if (cancelled) return;
        const l = new Lenis({ autoRaf: true, anchors: { offset: -96 }, lerp: 0.11 });
        lenis = l;
        const loading = document.querySelector(".s-loader") && !html.hasAttribute("data-s-skip");
        const left = LOADER_MS + 500 - performance.now();
        if (loading && left > 0) {
          l.stop();
          const t = window.setTimeout(() => l.start(), left);
          cleanups.push(() => window.clearTimeout(t));
        }
      });
    }
    cleanups.push(() => {
      cancelled = true;
      lenis?.destroy();
    });

    return () => cleanups.forEach((f) => f());
  }, []);
  return null;
}
