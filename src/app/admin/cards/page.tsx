"use client";
import { useApi } from "@/lib/use-api";
import { Action, Cell, Header, Hero, LoadError, Page, Row, Status, Table, TableSkeleton } from "@/components/admin/kit";

type Deck = { id: string; title: string; courseCode: string; status: string; cards: number; students: number; createdBy: string | null; createdAt: string };

/** K19: every flashcard deck in the admin's courses. */
export default function DecksPage() {
  const { data, error, reload } = useApi<{ decks: Deck[] }>("/admin/cards");
  return (
    <>
      <Header title="Flashcard decks">
        <Action href="/admin/cards/new?hand=1" kind="secondary">Write cards by hand</Action>
        <Action href="/admin/cards/new" icon="plus">New deck</Action>
      </Header>
      <Page>
        {error && !data ? (
          <LoadError onRetry={reload} />
        ) : !data ? (
          <TableSkeleton />
        ) : !data.decks.length ? (
          <Hero tone="sky" glyph="cards" title="Make your first deck" action={<Action href="/admin/cards/new">New deck</Action>}>
            Upload notes for one chapter and get cards on its key ideas. You read every card before students see it.
          </Hero>
        ) : (
          <Table cols={[{ label: "Deck" }, { label: "Course" }, { label: "From" }, { label: "Cards", align: "right" }, { label: "Students", align: "right" }, { label: "Status" }]} minWidth={760}>
            {data.decks.map((d) => (
              <Row key={d.id} href={`/admin/cards/view?id=${d.id}`}>
                <Cell strong>{d.title}</Cell>
                <Cell>{d.courseCode}</Cell>
                <Cell>{d.createdBy ?? "–"}</Cell>
                <Cell align="right">{d.cards || "–"}</Cell>
                <Cell align="right">{d.students || "–"}</Cell>
                <Cell>{d.status === "failed" ? <Status s="failed">Stuck</Status> : d.status === "processing" ? <Status s="processing">Making cards</Status> : <Status s={d.status} />}</Cell>
              </Row>
            ))}
          </Table>
        )}
      </Page>
    </>
  );
}
