"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Me } from "@/lib/types";
import { Banner, Skeleton } from "@/components/ui/kit";
import { Field } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Page, PageHead } from "@/components/account/ui";

/** I10: real names are checked; the old name stays on boards until the new one is approved. */
export default function ChangeName() {
  const { me, setMe } = useAuth();
  if (!me) {
    return (
      <Page width="narrow">
        <PageHead title="Change your name" />
        <div className="flex flex-col gap-4 pt-6" aria-busy="true"><Skeleton className="h-[52px]" /><Skeleton className="h-[52px]" /></div>
      </Page>
    );
  }
  return <NameForm key={me.id} me={me} onSaved={setMe} />;
}

function NameForm({ me, onSaved }: { me: Me; onSaved: (m: Me) => void }) {
  const router = useRouter();
  const [first, setFirst] = useState(me.firstName ?? "");
  const [last, setLast] = useState(me.surname ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const same = first.trim() === (me.firstName ?? "") && last.trim() === (me.surname ?? "");

  async function send() {
    setBusy(true);
    setErr(null);
    try {
      onSaved(await api<Me>("/me/profile", { method: "PATCH", body: { firstName: first.trim(), surname: last.trim() } }));
      router.push("/me/settings");
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  return (
    <Page width="narrow">
      <PageHead title="Change your name" sub="You can do this once every 30 days. A person checks it first." />
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="flex flex-col gap-5 pt-6">
          {me.pendingDisplayName && (
            <Banner tone="warn" icon="clock" title={`“${me.pendingDisplayName}” is waiting for a check`}>
              Boards show “{me.displayName}” until then, usually within a few hours.
            </Banner>
          )}
          <Field label="First name" value={first} onChange={(e) => setFirst(e.target.value)} autoComplete="given-name" disabled={!!me.pendingDisplayName} />
          <Field label="Surname" value={last} onChange={(e) => setLast(e.target.value)} autoComplete="family-name" disabled={!!me.pendingDisplayName} error={err ?? undefined} />
          <Banner icon="stopwatch">After this you can change it again in 30 days.</Banner>
        </div>
        <div className="flex flex-col gap-2 pt-8 max-lg:mt-auto lg:pt-6">
          {me.pendingDisplayName ? (
            <Button
              kind="secondary"
              full
              className="lg:w-[200px] lg:flex-none"
              loading={busy}
              working="Cancelling"
              onClick={async () => {
                setBusy(true);
                try {
                  onSaved(await api<Me>("/me/name-change", { method: "DELETE" }));
                } catch (e) {
                  setErr((e as ApiError).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Cancel the change
            </Button>
          ) : (
            <Button type="submit" full className="lg:w-[168px] lg:flex-none" loading={busy} working="Sending" disabled={same || !first.trim() || !last.trim()}>
              Send for checking
            </Button>
          )}
        </div>
      </form>
    </Page>
  );
}
