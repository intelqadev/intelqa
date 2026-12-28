"use client";
import { useApi } from "@/lib/use-api";
import { Skeleton, Tag } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { OwnerOnly, useCentre } from "@/components/partner/centre";
import { EmptyCard, LoadError, PageHead, Stat, Table } from "@/components/partner/bits";
import { dayMonth, downloadCsv, naira } from "@/components/partner/util";
import type { Earnings } from "@/components/partner/types";

export default function EarningsPage() {
  return (
    <OwnerOnly>
      <EarningsInner />
    </OwnerOnly>
  );
}

/** T15: each ₦500 that came in, with the cycle and all-time totals. Owner only. */
function EarningsInner() {
  const { overview: o } = useCentre();
  const { data, error, loading, reload } = useApi<Earnings>("/partner/earnings");
  const cut = o.partner.commissionNaira;
  const cycle = o.partner.cycleWord ?? "diet";

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-5" aria-busy>
        <PageHead title="Earnings" sub="Only the owner sees this" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[78px] rounded-[18px]" />)}</div>
        <Skeleton className="h-[34px] rounded-[12px]" />
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-4 w-full" />)}
      </div>
    );
  }
  if (!data) return <><PageHead title="Earnings" /><LoadError error={error} onRetry={reload} what="your earnings" /></>;

  if (data.rows.length === 0) {
    return (
      <>
        <PageHead title="Earnings" />
        <EmptyCard glyph="gem" title="No payments yet" action={<ButtonLink href="/centre/share" size="md">Share your link</ButtonLink>}>
          You get {naira(cut)} each time one of your students pays. It goes straight to your bank.
        </EmptyCard>
      </>
    );
  }

  return (
    <>
      <PageHead
        title="Earnings"
        sub="Only the owner sees this"
        action={
          <Button
            kind="secondary"
            size="md"
            icon="download"
            onClick={() =>
              downloadCsv(`${o.partner.code.toLowerCase()}-earnings.csv`, [
                ["Date", "Student", "Paid for", "You get", "Status"],
                ...data.rows.map((r) => [new Date(r.at).toISOString().slice(0, 10), r.firstName, r.paidFor ?? data.cycle.label, r.commissionNaira, r.status === "paid" ? "Paid" : "Reversed"]),
              ])
            }
          >
            Export
          </Button>
        }
      />
      {error && <LoadError error={error} onRetry={reload} what="the latest payments" />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label={`This ${cycle}`} value={naira(data.cycle.totalNaira)} />
        <Stat label="All time" value={naira(data.allTimeNaira)} />
        <Stat label="Per payment" value={naira(cut)} />
      </div>
      <Table head={["Date", "Student", "Paid for", "You get", "Status"]} align={["l", "l", "l", "r", "l"]}>
        {data.rows.map((r, i) => (
          <tr key={i}>
            <td className="font-bold whitespace-nowrap">{dayMonth(r.at)}</td>
            <td>{r.firstName}</td>
            <td>{r.paidFor ?? data.cycle.label}</td>
            <td className={`text-right tabular ${r.status === "reversed" ? "text-ink3 line-through" : ""}`}>{naira(r.commissionNaira)}</td>
            <td>{r.status === "paid" ? <Tag tone="ok">Paid</Tag> : <Tag tone="bad">Reversed</Tag>}</td>
          </tr>
        ))}
      </Table>
      {data.bankName && (
        <p className="text-[13px] text-ink2">
          Paystack sends each {naira(cut)} straight to {data.bankName}
          {data.accountName ? `, ${data.accountName}` : data.accountLast4 ? `, account ending ${data.accountLast4}` : ""}.
        </p>
      )}
    </>
  );
}
