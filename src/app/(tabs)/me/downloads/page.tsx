"use client";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useDownloads } from "@/lib/use-downloads";
import { useOnline } from "@/lib/use-online";
import { downloadCourse } from "@/lib/start";
import { askForPremium, isPremiumError } from "@/lib/premium";
import { odb } from "@/lib/offline";
import { Banner, Skeleton } from "@/components/ui/kit";
import { CourseTile } from "@/components/ui/form";
import { Button, ButtonLink } from "@/components/ui/button";
import { Spinner } from "@/components/ui/icon";
import { Empty, Modal, Page, PageHead, Row, Tile } from "@/components/account/ui";

const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const Device = () => (<><span className="lg:hidden">phone</span><span className="hidden lg:inline">computer</span></>);

/** I6: courses saved for offline, with their real size. Text only; figures load on tap. */
export default function Downloads() {
  const { me } = useAuth();
  const online = useOnline();
  const { courses, reload } = useDownloads();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<"network" | "storage" | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const saved = courses ?? [];
  const total = saved.reduce((s, c) => s + c.bytes, 0);
  const papersOf = (id: string) => me?.courses.find((c) => c.id === id)?.papers ?? 0;
  // Saved courses with papers added since, then courses not saved at all.
  const behind = saved.filter((d) => papersOf(d.courseId) > d.data.papers.length);
  const missing = (me?.courses ?? []).filter((c) => c.status === "live" && c.papers > 0 && !saved.some((d) => d.courseId === c.id));
  const remaining = behind.reduce((s, d) => s + papersOf(d.courseId) - d.data.papers.length, 0) + missing.reduce((s, c) => s + c.papers, 0);

  async function get(id: string) {
    setBusy(id);
    setFailed(null);
    try {
      await downloadCourse(id);
      await reload();
    } catch (e) {
      if (isPremiumError(e)) askForPremium((e as Error).message);
      else setFailed((e as Error).name === "QuotaExceededError" ? "storage" : "network");
      throw e;
    } finally {
      setBusy(null);
    }
  }

  async function getAll() {
    try {
      for (const id of [...behind.map((d) => d.courseId), ...missing.map((c) => c.id)]) await get(id);
    } catch {
      // get() already said what went wrong.
    }
  }

  if (courses && !saved.length) {
    return (
      <Page width="narrow">
        <PageHead title="Downloads" />
        {!online && <div className="pt-4"><Banner icon="offline">You are offline. Downloads need data.</Banner></div>}
        <Empty glyph="download" title={<>Nothing saved on this <Device /></>} action={<ButtonLink href="/practise" full className="lg:w-[168px] lg:flex-none">Choose a course</ButtonLink>}>
          Save a course and its papers work with no data. Most are about 200 KB.
        </Empty>
      </Page>
    );
  }

  return (
    <Page width="list">
      <PageHead title="Downloads" sub={courses ? <>{saved.length} course{saved.length === 1 ? "" : "s"}, {size(total)} on this <Device /></> : undefined} />
      <div className="flex flex-col gap-3 pt-4 empty:hidden">
        {!online && <Banner icon="offline">You are offline. You can use what is saved; new downloads need data.</Banner>}
        {failed === "network" && <Banner tone="bad" icon="report" title="The download stopped">Try again when your connection is steadier.</Banner>}
      </div>
      <div className="flex flex-col pt-3">
        {!courses && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="my-2 h-[68px]" />)}
        {saved.map((d, i) => {
          const all = papersOf(d.courseId);
          const have = d.data.papers.length;
          return (
            <Row
              key={d.courseId}
              lead={<CourseTile code={d.code} size={68} />}
              title={d.code}
              sub={`${all > have ? `${have} of ${all}` : have} paper${(all || have) === 1 ? "" : "s"}, ${size(d.bytes)}`}
              right={
                busy === d.courseId ? (
                  <Spinner size={18} />
                ) : (
                  <button type="button" onClick={() => setRemove(d.courseId)} className="min-h-11 px-1 text-[16px] font-bold text-ink lg:text-[12px]" aria-label={`Remove ${d.code}`}>
                    Remove
                  </button>
                )
              }
              last={i === saved.length - 1}
            />
          );
        })}
      </div>
      {remaining > 0 && (
        <div className="pt-6 max-lg:mt-auto lg:pt-5">
          <Button full className="lg:w-auto lg:flex-none" loading={!!busy} working="Downloading" disabled={!online} onClick={getAll}>
            Download remaining {remaining} paper{remaining === 1 ? "" : "s"}
          </Button>
        </div>
      )}

      <Modal open={failed === "storage"} onClose={() => setFailed(null)} label="Out of space">
        <Tile glyph="storage" tone="bad" />
        <strong className="font-display text-[28px] text-ink">Your <Device /> is out of space</strong>
        <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">Free up a little space, or remove a course you have finished with, then try again.</p>
        <Button full onClick={() => setFailed(null)}>OK</Button>
      </Modal>
      <Modal open={!!remove} onClose={() => setRemove(null)} label="Remove download">
        <strong className="font-display text-[28px] text-ink">Remove this download?</strong>
        <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">You will need data to open the course again. Results already saved are not affected.</p>
        <Button
          full
          kind="danger"
          loading={removing}
          working="Removing"
          onClick={async () => {
            setRemoving(true);
            await odb().courses.delete(remove!).catch(() => {});
            await reload();
            setRemoving(false);
            setRemove(null);
          }}
        >
          Remove
        </Button>
        <Button full kind="quiet" onClick={() => setRemove(null)}>Keep it</Button>
      </Modal>
    </Page>
  );
}
