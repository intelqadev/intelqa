"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Banner, useToast } from "@/components/ui/kit";
import { Check, Field } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { OwnerOnly, useCentre } from "@/components/partner/centre";
import { CentreBadge, PageHead, Panel } from "@/components/partner/bits";
import { shrinkImage, stageOptions } from "@/components/partner/util";

export default function ProfilePage() {
  return (
    <OwnerOnly>
      <ProfileInner />
    </OwnerOnly>
  );
}

const initialsOf = (s: string) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

/** T20: the name, logo and levels students see when they join through the centre. */
function ProfileInner() {
  const { overview: o, reload } = useCentre();
  const p = o.partner;
  const paths = useApi<Parameters<typeof stageOptions>[0]>("/catalog/paths");
  const [name, setName] = useState(p.name);
  const [area, setArea] = useState(p.area ?? "");
  const [phone, setPhone] = useState(p.phone ?? "");
  const [stages, setStages] = useState<string[]>(p.stages ?? []);
  const [logo, setLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const options = stageOptions(paths.data, p.stages ?? []);

  const dirty = name !== p.name || area !== (p.area ?? "") || phone !== (p.phone ?? "") || logo != null || stages.join("|") !== (p.stages ?? []).join("|");
  const ok = name.trim().length >= 2 && stages.length > 0;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/partner/profile", { method: "PATCH", body: { name: name.trim(), area: area.trim(), phone: phone.trim(), stages, ...(logo ? { logo } : {}) } });
      reload();
      setLogo(null);
      toast.show("Saved", "Students see the new details straight away.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const badge = { logoUrl: logo ?? p.logoUrl, initials: initialsOf(name) };

  return (
    <>
      <PageHead title="Centre profile" action={<Button size="md" disabled={!dirty || !ok} loading={busy} working="Saving" onClick={save}>Save</Button>} />
      {error && <Banner tone="bad" icon="report">{error}</Banner>}
      <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr] lg:items-start">
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <CentreBadge {...badge} size={66} />
            <Button kind="secondary" size="md" onClick={() => file.current?.click()}>
              {badge.logoUrl ? "Change logo" : "Add your logo"}
            </Button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  setLogo(await shrinkImage(f));
                } catch (err) {
                  setError((err as Error).message);
                }
              }}
            />
          </div>
          <Field label="Name students see" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <Field label="Area" value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} />
          <Field label="Phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="flex flex-col">
            <span className="pb-1 text-[14px] font-bold">Levels you teach</span>
            {paths.error && !paths.data && (
              <Banner tone="bad" icon="report" action={<Button size="sm" kind="secondary" onClick={paths.reload}>Try again</Button>}>We couldn&apos;t load every exam level.</Banner>
            )}
            {options.map((l, i) => (
              <div key={l} className={i ? "border-t border-line" : ""}>
                <Check title={l} on={stages.includes(l)} onChange={(on) => setStages((s) => (on ? [...s, l] : s.filter((x) => x !== l)))} />
              </div>
            ))}
          </div>
        </div>
        <Panel title="What students see">
          <div className="flex items-center gap-3 rounded-[16px] bg-raised px-3 py-3">
            <CentreBadge {...badge} size={40} />
            <span className="flex min-w-0 flex-col">
              <span className="text-[12px] font-bold">Joining through</span>
              <strong className="truncate text-[16px]">{name.trim() || p.name}</strong>
            </span>
          </div>
        </Panel>
      </div>
      {toast.node}
    </>
  );
}
