"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { Gate } from "@/components/gate";
import { ErrorLine, Facts, Header, Hero, LoadError, Page, Panel, errText } from "@/components/admin/kit";
import { SuspendDialog, perQ, testName, useModeration } from "@/components/admin/mod-bits";
import { Skeleton, fmtClock, useToast } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";

export default function HeldPage() {
  return (
    <Gate need="super">
      <Suspense>
        <HeldTest />
      </Suspense>
    </Gate>
  );
}

/** K24 one held test, with the K27 suspend dialog. */
function HeldTest() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const { sessions } = useModeration();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ban, setBan] = useState(false);
  const toast = useToast();
  const h = sessions.data?.sessions.find((s) => s.id === id);
  const back = { href: "/admin/moderation", label: "Moderation" };

  async function resolve(action: "allow" | "keep_off" | "hide_student") {
    if (!h) return;
    setBusy(action);
    setErr(null);
    try {
      await api(`/admin/moderation/sessions/${h.id}`, { method: "POST", body: { action } });
      router.push("/admin/moderation");
    } catch (e) {
      setErr(errText(e));
      setBusy(null);
    }
  }

  if (sessions.error && !sessions.data) {
    return (
      <>
        <Header back={back} title="Held test" />
        <Page><LoadError onRetry={sessions.reload} /></Page>
      </>
    );
  }
  if (!sessions.data) {
    return (
      <>
        <Header back={back} title={<Skeleton className="h-9 w-80" />} />
        <Page>
          <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <Skeleton className="h-[300px] rounded-[20px]" />
            <Skeleton className="h-[300px] rounded-[20px]" />
          </div>
        </Page>
      </>
    );
  }
  if (!h) {
    return (
      <>
        <Header back={back} title="Held test" />
        <Page>
          <Hero glyph="check" title="Already decided" action={<ButtonLink href="/admin/moderation" size="md" className="h-12">Back to held tests</ButtonLink>}>
            Someone has dealt with this test, or the link is old.
          </Hero>
        </Page>
      </>
    );
  }

  const secs = h.secondsPerQuestion;
  const max = Math.max(4, ...secs);
  const fast = secs.filter((s) => s < 3).length;
  const name = h.student.name ?? "This student";

  return (
    <>
      <Header back={back} title={`${name}, ${testName(h)}`} sub={`${h.score} of ${h.maxScore} in ${fmtClock(h.timeTakenSec)}`} />
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="grid items-start gap-5 lg:grid-cols-[1.65fr_1fr] lg:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <Panel title="Seconds on each question">
              <div className="flex h-[150px] items-end gap-1.5 lg:gap-2.5" role="img" aria-label={`Seconds on each question. ${fast} of ${secs.length} took under 3 seconds.`}>
                {secs.map((s, i) => (
                  <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`Question ${i + 1}: ${s} s`}>
                    <div className={`w-full max-w-[18px] rounded-full ${i === secs.length - 1 ? "bg-navy dark:bg-white" : "bg-sky"}`} style={{ height: `${Math.max(8, (s / max) * 100)}%` }} />
                  </div>
                ))}
              </div>
              <div className="-mt-2 flex gap-1.5 lg:gap-2.5" aria-hidden>
                {secs.map((_, i) => <span key={i} className="min-w-0 flex-1 text-center text-[12px] text-ink2">{secs.length > 30 && i % 5 ? "" : i + 1}</span>)}
              </div>
              <span className="text-[14px] text-ink2">
                {fast} of {secs.length} under 3 seconds. {perQ(h).toFixed(1)} s a question on average{h.paperAverageSpq ? `; others take ${h.paperAverageSpq} s on this paper` : ""}.
              </span>
            </Panel>
            <Panel title="This account">
              <Facts
                rows={[
                  ...(h.usualSpq != null ? [["Usual time per question", `${h.usualSpq} s`] as [string, string]] : []),
                  ...(h.usualPct != null ? [["Usual score", `${h.usualPct}%`] as [string, string]] : []),
                  ["Ranked tests", h.history.total],
                  ["Tests under 3 s a question", h.history.fast],
                  ...(h.heldBefore != null ? [["Tests held before", h.heldBefore] as [string, number]] : []),
                ]}
              />
            </Panel>
          </div>
          <Panel title="Decide">
            <div className="flex flex-col gap-3">
              <Button full size="md" className="h-12" loading={busy === "allow"} onClick={() => resolve("allow")}>Allow on board</Button>
              <Button full kind="secondary" size="md" className="h-12" loading={busy === "keep_off"} onClick={() => resolve("keep_off")}>Keep this one off</Button>
              <Button full kind="secondary" size="md" className="h-12" loading={busy === "hide_student"} onClick={() => resolve("hide_student")}>Hide student from boards</Button>
              <Button full kind="quiet" size="md" className="h-12" onClick={() => setBan(true)}>Suspend account</Button>
            </div>
            <p className="text-[14px] text-ink2">XP and streak still count whatever you pick.</p>
          </Panel>
        </div>
      </Page>
      {ban && (
        <SuspendDialog
          student={{ id: h.student.id, name: h.student.name ?? "" }}
          onClose={() => setBan(false)}
          onDone={(ref) => {
            setBan(false);
            toast.show(`${name} is suspended`, ref ? `Reference ${ref}` : undefined);
            sessions.reload();
          }}
        />
      )}
      {toast.node}
    </>
  );
}
