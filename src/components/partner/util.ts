"use client";

export const naira = (n: number | null | undefined) => `₦${Math.round(n ?? 0).toLocaleString("en-NG")}`;

const DAY = 86_400_000;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function daysAgo(iso: string | null | undefined) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round((startOfDay(new Date()) - startOfDay(d)) / DAY);
}

/** "27 December" */
export function dayMonth(iso: string | null | undefined) {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "–";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

/** "Today", "Yesterday", else "19 December". */
export function lastSeen(iso: string | null | undefined) {
  const n = daysAgo(iso);
  if (n == null) return "–";
  if (n <= 0) return "Today";
  if (n === 1) return "Yesterday";
  return dayMonth(iso);
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** "https://intelqa.app/r/APEX" → "intelqa.app/r/APEX" */
export const displayLink = (link: string) => link.replace(/^https?:\/\//, "").replace(/\/$/, "");

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older phones: fall back to a hidden textarea.
    try {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Used when the server has no message yet. */
export function defaultMessage(kind: "centre" | "ambassador", link: string, exams?: string) {
  const short = displayLink(link);
  if (kind === "ambassador") return `I practise past questions on IntelQA. Real exam clock, and every answer explained.\n\nJoin through my link: ${short}`;
  return `We now practise${exams ? ` for ${exams}` : ""} on IntelQA. Past questions with a real exam clock, and every answer explained.\n\nJoin through our link so I can see which topics to cover in class: ${short}`;
}

/** "ICAN and CIPM" from ["ICAN Foundation", "ICAN Skills", "CIPM"]. */
export function examNames(stages: string[] | undefined) {
  const bodies = [...new Set((stages ?? []).map((s) => s.split(" ")[0]).filter(Boolean))];
  if (bodies.length <= 1) return bodies[0] ?? "";
  return `${bodies.slice(0, -1).join(", ")} and ${bodies[bodies.length - 1]}`;
}

type Paths = { professional?: { bodies?: { shortCode: string; status?: string; stages?: { name: string }[] }[] } };

/** Level chips for centres: "ICAN Foundation", "ICAN Skills", "CIPM" (one-stage bodies go by name alone). */
export function stageOptions(paths: Paths | null | undefined, keep: string[] = []) {
  const out: string[] = [];
  for (const b of paths?.professional?.bodies ?? []) {
    if (b.status && b.status !== "live") continue;
    const st = b.stages ?? [];
    if (st.length <= 1) out.push(b.shortCode);
    else for (const s of st) out.push(`${b.shortCode} ${s.name}`);
  }
  for (const k of keep) if (!out.includes(k)) out.push(k);
  return out;
}

/** Make a logo small enough to send as a data URL (256px on the long side). */
export function shrinkImage(file: File, max = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file isn't a picture we can read. Try a PNG or JPG."));
    };
    img.src = url;
  });
}

/** Spreadsheet download for Export buttons. */
export function downloadCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob([rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
