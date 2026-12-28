"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Filters, Option, errText, inputCls } from "@/components/admin/kit";
import { Dialog } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export type Held = {
  id: string;
  student: { id: string; name: string | null; joined: string };
  courseCode: string;
  mode: string;
  score: number;
  maxScore: number;
  timeTakenSec: number;
  flagReason: string | null;
  submittedAt: string;
  secondsPerQuestion: number[];
  paperAverageSpq: number | null;
  history: { total: number; fast: number };
  /** Newer fields; may be missing. */
  title?: string;
  usualSpq?: number | null;
  usualPct?: number | null;
  heldBefore?: number;
};
export type NameReq = { id: string; current: string | null; requested: string; at: string | null };
export type Hidden = { id: string; name: string | null; suspended: boolean; reason?: string | null; since?: string | null };

export const MODE: Record<string, string> = { exam: "exam", drill: "drill", daily: "daily", topic: "topic practice", quiz: "quiz" };
export const testName = (h: Held) => h.title ?? `${h.courseCode} ${MODE[h.mode] ?? h.mode}`;
export const perQ = (h: Held) => h.timeTakenSec / Math.max(1, h.secondsPerQuestion.length);

export function useModeration() {
  const sessions = useApi<{ sessions: Held[] }>("/admin/moderation/sessions");
  const names = useApi<{ names: NameReq[] }>("/admin/moderation/names");
  const hidden = useApi<{ students: Hidden[] }>("/admin/moderation/hidden");
  return { sessions, names, hidden };
}

export type ModTab = "held" | "names" | "hidden";

/** "Held tests, 2 / Names, 3 / Hidden, 2" chips. */
export function ModTabs({ tab, counts }: { tab: ModTab; counts: Partial<Record<ModTab, number>> }) {
  const router = useRouter();
  const lab = (l: string, n?: number) => (n != null ? `${l}, ${n}` : l);
  return (
    <Filters
      value={tab}
      onChange={(t) => router.replace(t === "held" ? "/admin/moderation" : `/admin/moderation?tab=${t}`)}
      options={[
        { value: "held", label: lab("Held tests", counts.held) },
        { value: "names", label: lab("Names", counts.names) },
        { value: "hidden", label: lab("Hidden", counts.hidden) },
      ]}
    />
  );
}

const REASONS = ["Sharing answer keys during live exams", "Using several accounts", "Abusive or impersonating name"];

/** K27: the strongest action, so it has the most friction. Typing the name confirms it. */
export function SuspendDialog({ student, onClose, onDone }: { student: { id: string; name: string }; onClose: () => void; onDone: (ref: string | null) => void }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [confirmName, setConfirmName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ok = confirmName.trim() === student.name.trim() && !!student.name.trim();

  async function go() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ ref?: string }>(`/admin/students/${student.id}/suspend`, { method: "POST", body: { reason, confirmName } });
      onDone(r.ref ?? null);
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} label="Suspend account">
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Suspend {student.name}?</h2>
      <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Reason">
        {REASONS.map((r) => <Option key={r} title={r} chosen={reason === r} onClick={() => setReason(r)} />)}
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-bold">Type the name to confirm</span>
        <input value={confirmName} onChange={(e) => setConfirmName(e.target.value)} placeholder={student.name} className={inputCls} autoComplete="off" />
      </label>
      <p className="text-[14px] leading-relaxed text-ink2">They are signed out and removed from every board. They see this reason and a reference to quote.</p>
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex items-center gap-2">
        <Button kind="danger" size="md" className="h-12" loading={busy} working="Suspending" disabled={!ok} onClick={go}>Suspend account</Button>
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
