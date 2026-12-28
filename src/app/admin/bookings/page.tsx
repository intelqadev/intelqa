"use client";
import { Fragment, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Cell, ErrorLine, Filters, Header, Hero, LoadError, Page, Row, Table, TableSkeleton, dayMonth, errText, when } from "@/components/admin/kit";
import { Gate } from "@/components/gate";
import { Icon } from "@/components/ui/icon";

type Status = "new" | "contacted" | "done";
type Booking = {
  id: string;
  kind: "demo" | "centre" | "school" | "student";
  name: string;
  email: string;
  phone: string;
  organisation: string | null;
  role: string | null;
  interest: string | null;
  preferredDate: string | null;
  preferredTime: string | null;
  message: string | null;
  status: Status;
  createdAt: string;
};

const KIND = { demo: "Demo", centre: "Tutorial centre", school: "School", student: "Student" } as const;
const STATUS: Record<Status, string> = { new: "New", contacted: "Contacted", done: "Done" };

export default function BookingsPage() {
  return (
    <Gate need="super">
      <Bookings />
    </Gate>
  );
}

/** Requests from "Book a session" on the website. Mark each one as you get back to them. */
function Bookings() {
  const [tab, setTab] = useState<Status>("new");
  const { data, error, reload, mutate } = useApi<{ rows: Booking[] }>(`/admin/bookings?status=${tab}`);
  const [open, setOpen] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function setStatus(b: Booking, status: Status) {
    setSaving(b.id);
    setErr(null);
    try {
      await api(`/admin/bookings/${b.id}`, { method: "PATCH", body: { status } });
      // It now belongs under another filter, so it leaves this list.
      mutate((d) => d && { rows: d.rows.filter((r) => r.id !== b.id || status === tab) });
    } catch (e) {
      setErr(errText(e));
    } finally {
      setSaving(null);
    }
  }

  return (
    <>
      <Header title="Bookings" sub="Requests from Book a session on the website." />
      <Page>
        <Filters value={tab} onChange={(v) => { setTab(v); setOpen(null); }} options={(Object.keys(STATUS) as Status[]).map((s) => ({ value: s, label: STATUS[s] }))} />
        {err && <ErrorLine>{err}</ErrorLine>}
        {!data ? (
          error ? <LoadError onRetry={reload} title="Bookings did not load">Check your connection and try again.</LoadError> : <TableSkeleton rows={4} />
        ) : !data.rows.length ? (
          <Hero glyph="calendar" title={tab === "new" ? "No bookings yet" : `Nothing marked ${STATUS[tab].toLowerCase()}`}>
            {tab === "new" ? "When someone books a session on the website, it shows up here." : "Bookings move here when you change their status."}
          </Hero>
        ) : (
          <Table
            cols={[{ label: "Name" }, { label: "Kind" }, { label: "Organisation" }, { label: "Interest" }, { label: "Preferred" }, { label: "Contact" }, { label: "Status" }]}
            minWidth={1000}
          >
            {data.rows.map((b) => (
              <Fragment key={b.id}>
                <Row onClick={b.message ? () => setOpen((o) => (o === b.id ? null : b.id)) : undefined} label={b.message ? `${open === b.id ? "Hide" : "Show"} message from ${b.name}` : undefined}>
                  <Cell strong>
                    <span className="flex items-center gap-1.5">
                      {b.message && <Icon name={open === b.id ? "chevD" : "chevR"} size={16} />}
                      <span className="flex flex-col">
                        {b.name}
                        <span className="text-[13px] font-normal text-ink3">{when(b.createdAt)}</span>
                      </span>
                    </span>
                  </Cell>
                  <Cell>{KIND[b.kind] ?? b.kind}</Cell>
                  <Cell>{b.organisation ? `${b.organisation}${b.role ? `, ${b.role}` : ""}` : b.role}</Cell>
                  <Cell>{b.interest}</Cell>
                  <Cell>{b.preferredDate || b.preferredTime ? [b.preferredDate && dayMonth(b.preferredDate), b.preferredTime].filter(Boolean).join(", ") : "Any time"}</Cell>
                  <Cell>
                    <span className="flex flex-col" onClick={(e) => e.stopPropagation()}>
                      <a href={`mailto:${b.email}`} className="underline-offset-2 hover:underline">{b.email}</a>
                      <a href={`tel:${b.phone.replace(/\s/g, "")}`} className="text-ink2 underline-offset-2 hover:underline">{b.phone}</a>
                    </span>
                  </Cell>
                  <Cell>
                    <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="relative flex items-center">
                      <select
                        aria-label={`Status for ${b.name}`}
                        value={b.status}
                        disabled={saving === b.id}
                        onChange={(e) => setStatus(b, e.target.value as Status)}
                        className="h-10 appearance-none rounded-[10px] border-[1.5px] border-line bg-surface pr-8 pl-3 text-[14px] font-bold text-ink outline-none focus:border-ink disabled:text-ink4"
                      >
                        {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}
                      </select>
                      <span className="pointer-events-none absolute right-2.5"><Icon name="chevD" size={14} /></span>
                    </span>
                  </Cell>
                </Row>
                {open === b.id && b.message && (
                  <tr>
                    <td colSpan={7} className="border-b border-line bg-raised px-4 py-4 text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{b.message}</td>
                  </tr>
                )}
              </Fragment>
            ))}
          </Table>
        )}
      </Page>
    </>
  );
}
