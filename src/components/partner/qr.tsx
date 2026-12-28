"use client";
import { useEffect, useState } from "react";

/** SVG markup for a QR code of `value`, made in the browser (no network). */
export function useQrSvg(value: string | null | undefined) {
  const [svg, setSvg] = useState<{ value: string; svg: string } | null>(null);
  useEffect(() => {
    if (!value) return;
    let live = true;
    import("qrcode")
      .then((q) => q.toString(value, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0C2947", light: "#FFFFFF" } }))
      .then((s) => live && setSvg({ value, svg: s }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [value]);
  return svg && svg.value === value ? svg.svg : null;
}

export function QrCode({ value, size }: { value: string; size: number }) {
  const svg = useQrSvg(value);
  return (
    <span
      role="img"
      aria-label={`QR code for ${value}`}
      className="block [&>svg]:h-full [&>svg]:w-full"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

const QA_PATHS = `<path d="M72 0a72 72 0 1 0 0.01 0ZM72 36a36 36 0 1 1-0.01 0Z" fill="#0C2947" fill-rule="evenodd" clip-path="url(#c)"/><path d="M64 84 78 70 104 96 90 110Z" fill="#0C2947"/><path d="M110 144 167 2H207L260 144H222L213 118H158L149 144Z" fill="#0C2947"/><path d="M167 95H204L213 118H158Z" fill="#FF6945"/>`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/**
 * Opens the A4 class poster in a new tab and asks the browser to print it, where "Save as PDF"
 * gives the file. The window opens before any await so phones don't block it as a pop-up.
 */
export async function printPoster({ link, code, name, line }: { link: string; code: string; name: string; line: string }) {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write("<title>Class poster</title><p style='font-family:system-ui;padding:24px'>Making your poster…</p>");
  const q = await import("qrcode");
  const qr = await q.toString(link, { type: "svg", margin: 0, color: { dark: "#0C2947", light: "#FFFFFF" } });
  w.document.open();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(name)} · IntelQA poster</title>
<style>
@page { size: A4; margin: 0 }
* { box-sizing: border-box; margin: 0 }
body { font-family: Onest, system-ui, -apple-system, "Segoe UI", sans-serif; color: #0C2947; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.p { width: 210mm; height: 297mm; background: #9CDBFF; padding: 22mm 20mm; display: flex; flex-direction: column }
.logo { display: flex; align-items: baseline; font-weight: 800; font-size: 34pt; letter-spacing: -0.04em }
.logo svg { height: 0.72em; width: 1.3em; margin-left: 0.02em }
h1 { font-size: 64pt; line-height: 1; letter-spacing: -0.03em; font-weight: 800; margin-top: 40mm }
.sub { font-size: 20pt; margin-top: 8mm; max-width: 150mm; line-height: 1.35 }
.foot { margin-top: auto; display: flex; gap: 12mm; align-items: center }
.qr { background: #fff; border-radius: 8mm; padding: 7mm; width: 78mm; height: 78mm }
.qr svg { width: 100%; height: 100% }
.scan { font-size: 16pt } .code { font-size: 54pt; font-weight: 800; letter-spacing: -0.02em; line-height: 1.1 } .name { font-size: 16pt; font-weight: 700 }
</style></head><body><div class="p">
<div class="logo">Intel<svg viewBox="0 0 260 144"><defs><clipPath id="c"><path d="M-4 -12H162L96 156H-4Z"/></clipPath></defs>${QA_PATHS}</svg></div>
<h1>Practise the real exam</h1>
<p class="sub">${esc(line)}</p>
<div class="foot"><div class="qr">${qr}</div><div><p class="scan">Scan, or type</p><p class="code">${esc(code)}</p><p class="name">${esc(name)}</p></div></div>
</div><script>window.onload=function(){setTimeout(function(){window.print()},250)}</script></body></html>`);
  w.document.close();
  return true;
}
