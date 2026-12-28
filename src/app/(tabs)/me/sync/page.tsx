"use client";
import Link from "next/link";
import { useState } from "react";
import { usePendingSync } from "@/lib/use-downloads";
import { useOnline } from "@/lib/use-online";
import { syncAll } from "@/lib/sync";
import { Banner, Tag } from "@/components/ui/kit";
import { CourseTile } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Empty, Page, PageHead } from "@/components/account/ui";

/** "Today, 7:12 am" / "Yesterday, 9:40 pm" / "Mon 21 Dec, 8:05 am" */
function when(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
  const day = (x: Date) => x.toDateString();
  const y = new Date(Date.now() - 864e5);
  const label = day(d) === day(new Date()) ? "Today" : day(d) === day(y) ? "Yesterday" : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return `${label}, ${time}`;
}

/** I7: results finished offline, with provisional scores. They send on their own. */
export default function SyncQueue() {
  const rows = usePendingSync();
  const online = useOnline();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (!rows.length) {
    return (
      <Page width="narrow">
        <PageHead title="Waiting to sync" />
        <Empty glyph="check" title="Everything has been sent">Tests you sit without data wait here until you are online.</Empty>
      </Page>
    );
  }
  return (
    <Page width="list">
      <PageHead title="Waiting to sync" sub="These send by themselves when you are online." />
      <div className="flex flex-col pt-4">
        {rows.map((r, i) => (
          <Link key={r.clientId} href={`/result?c=${r.clientId}`} className={`flex items-center gap-4 py-3.5 hover:bg-raised/60 ${i < rows.length - 1 ? "border-b border-line" : ""}`}>
            <CourseTile code={r.courseCode} size={68} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <strong className="truncate text-[18px] font-bold text-ink lg:text-[15px]">{r.title}{r.provisional ? `, ${r.provisional.score} of ${r.provisional.maxScore}` : ""}</strong>
              <span className="text-[15px] text-ink3 lg:text-[13px]">{when(r.submittedAt)}</span>
            </span>
            <Tag>Provisional</Tag>
          </Link>
        ))}
      </div>
      <div className="mt-5 flex items-start gap-3 rounded-[20px] bg-raised px-5 py-4 text-[15px] leading-snug text-ink lg:text-[13px]">
        <Icon name="board" size={22} />
        <span>Offline tests add XP but never change your course rank.</span>
      </div>
      {msg && <div className="pt-4"><Banner tone={msg.startsWith("Sent") ? "ok" : "info"}>{msg}</Banner></div>}
      <div className="pt-6 max-lg:mt-auto">
        <Button
          kind="secondary"
          full
          className="lg:w-[168px] lg:flex-none"
          loading={busy}
          working="Sending"
          disabled={!online}
          onClick={async () => {
            setBusy(true);
            setMsg(null);
            try {
              const r = await syncAll();
              setMsg(r.synced ? `Sent ${r.synced} result${r.synced === 1 ? "" : "s"}.` : "Nothing went yet. We will keep trying.");
            } catch {
              setMsg("Nothing went yet. We will keep trying.");
            } finally {
              setBusy(false);
              // The pending list reloads on focus; nudge it so sent results drop off now.
              window.dispatchEvent(new Event("focus"));
            }
          }}
        >
          {online ? "Try now" : "Waiting for data"}
        </Button>
      </div>
    </Page>
  );
}
