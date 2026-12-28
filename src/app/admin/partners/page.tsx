"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Action, Cell, Filters, Header, Hero, LoadError, Page, Row, Status, Table, TableSkeleton, naira } from "@/components/admin/kit";
import { Gate } from "@/components/gate";

type PartnerRow = {
  id: string;
  kind: "centre" | "ambassador";
  name: string;
  area: string | null;
  institution: string | null;
  code: string;
  students: number;
  paying: number;
  paidOutNaira: number;
  status: "invited" | "setting_up" | "live" | "paused";
};

type Tab = "all" | "centre" | "ambassador" | "invited" | "setting_up" | "paused";

export default function PartnersPage() {
  return (
    <Gate need="super">
      <Partners />
    </Gate>
  );
}

/** K31: tutorial centres and ambassadors, with what they brought and what they were paid. */
function Partners() {
  const { data, error, reload } = useApi<{ rows: PartnerRow[] }>("/admin/partners");
  const [tab, setTab] = useState<Tab>("all");
  const add = <Action href="/admin/partners/new" icon="plus">Add partner</Action>;

  if (!data) {
    return (
      <>
        <Header title="Partners">{add}</Header>
        <Page>{error ? <LoadError onRetry={reload} title="Partners did not load">Check your connection and try again.</LoadError> : <TableSkeleton rows={4} />}</Page>
      </>
    );
  }

  if (!data.rows.length) {
    return (
      <>
        <Header title="Partners" />
        <Page>
          <Hero glyph="users" title="Add your first partner" action={<Action href="/admin/partners/new">Add partner</Action>}>
            Tutorial centres and ambassadors bring students with their own link, and earn ₦500 on each payment.
          </Hero>
        </Page>
      </>
    );
  }

  const rows = data.rows.filter((p) => tab === "all" || p.kind === tab || p.status === tab);
  return (
    <>
      <Header title="Partners">{add}</Header>
      <Page>
        <Filters
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: "All" },
            { value: "centre", label: "Tutorial centres" },
            { value: "ambassador", label: "Ambassadors" },
            { value: "invited", label: "Waiting for setup" },
            { value: "setting_up", label: "Waiting for bank" },
            { value: "paused", label: "Paused" },
          ]}
        />
        {rows.length ? (
          <Table
            cols={[{ label: "Partner" }, { label: "Type" }, { label: "Code" }, { label: "Students", align: "right" }, { label: "Paying", align: "right" }, { label: "Paid out", align: "right" }, { label: "Status" }]}
            minWidth={820}
          >
            {rows.map((p) => (
              <Row key={p.id} href={`/admin/partners/view?id=${p.id}`} label={`Open ${p.name}`}>
                <Cell strong>{p.name}</Cell>
                <Cell>{p.kind === "centre" ? "Centre" : "Ambassador"}</Cell>
                <Cell>{p.code}</Cell>
                <Cell align="right">{p.students.toLocaleString()}</Cell>
                <Cell align="right">{p.paying.toLocaleString()}</Cell>
                <Cell align="right">{naira(p.paidOutNaira)}</Cell>
                <Cell><Status s={p.status} /></Cell>
              </Row>
            ))}
          </Table>
        ) : (
          <p className="py-6 text-[15px] text-ink2">No partners here.</p>
        )}
      </Page>
    </>
  );
}
