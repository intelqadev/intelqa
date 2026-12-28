"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Action, Cell, ErrorLine, Header, Hero, LoadError, Page, Row, Status, Table, TableSkeleton, errText, naira } from "@/components/admin/kit";
import { Gate } from "@/components/gate";
import { Dialog, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

type Discount = {
  id: string;
  code: string;
  label: string;
  offer: string;
  path: "university" | "jamb" | "professional" | null;
  startsAt: string;
  endsAt: string;
  uses: number;
  maxUses: number | null;
  givenNaira: number;
  status: "on" | "scheduled" | "ended" | "off";
};

const FOR = { university: "University", jamb: "JAMB", professional: "Professional" } as const;

/** "1 December to 31 January", or "5 to 20 January" inside one month. */
function span(a: string, b: string) {
  const s = new Date(a);
  const e = new Date(b);
  const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) return `${s.getDate()} to ${day(e)}`;
  return `${day(s)} to ${day(e)}`;
}

export default function DiscountsPage() {
  return (
    <Gate need="super">
      <Discounts />
    </Gate>
  );
}

/** K35: discount links. Partners still get their commission on a discounted payment. */
function Discounts() {
  const { data, error, reload } = useApi<{ rows: Discount[] }>("/admin/discounts");
  const [off, setOff] = useState<Discount | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const add = <Action href="/admin/discounts/new" icon="plus">New discount</Action>;

  async function turnOff() {
    if (!off) return;
    setBusy(true);
    setErr(null);
    try {
      await api(`/admin/discounts/${off.id}/off`, { method: "POST" });
      toast.show(`${off.code} is off`, "The link now shows the full price.");
      setOff(null);
      reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {toast.node}
      <Header title="Discounts">{data?.rows.length ? add : null}</Header>
      <Page>
        {!data ? (
          error ? <LoadError onRetry={reload} title="Discounts did not load">Check your connection and try again.</LoadError> : <TableSkeleton rows={3} />
        ) : !data.rows.length ? (
          <Hero glyph="award" title="No discounts yet" action={<Action href="/admin/discounts/new">New discount</Action>}>
            A discount is a link like intelqa.app/d/RESUMPTION. Partners still get ₦500 on a discounted payment.
          </Hero>
        ) : (
          <>
            <p className="-mt-2 text-[15px] text-ink2">Partners still get ₦500 on a discounted payment.</p>
            <Table cols={[{ label: "Code" }, { label: "Offer" }, { label: "For" }, { label: "Dates" }, { label: "Used", align: "right" }, { label: "Given", align: "right" }, { label: "Status" }]} minWidth={860}>
              {data.rows.map((d) => {
                const open = d.status === "on" || d.status === "scheduled";
                return (
                  <Row key={d.id} onClick={open ? () => { setErr(null); setOff(d); } : undefined} label={open ? `Turn off ${d.code}` : undefined}>
                    <Cell strong>{d.code}</Cell>
                    <Cell>{d.offer}</Cell>
                    <Cell>{d.path ? FOR[d.path] : "Everyone"}</Cell>
                    <Cell>{span(d.startsAt, d.endsAt)}</Cell>
                    <Cell align="right">{d.maxUses ? `${d.uses} of ${d.maxUses}` : d.uses}</Cell>
                    <Cell align="right">{naira(d.givenNaira)}</Cell>
                    <Cell><Status s={d.status} /></Cell>
                  </Row>
                );
              })}
            </Table>
          </>
        )}
      </Page>

      <Dialog open={!!off} onClose={() => setOff(null)} label="Turn off this discount">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Turn off {off?.code}?</h2>
        <p className="text-[15px] leading-relaxed text-ink2">Anyone who opens the link from now on pays the full price. Payments already made keep their discount.</p>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button kind="danger" size="md" className="h-12" loading={busy} working="Turning off" onClick={turnOff}>Turn off</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setOff(null)}>Keep it</Button>
        </div>
      </Dialog>
    </>
  );
}
