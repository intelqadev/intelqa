import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/** Column names as plain text, for the phone card layout (a hidden or icon heading gives ""). */
export function labelsOf(head: ReactNode[]): string[] {
  return head.map((h) => (typeof h === "string" || typeof h === "number" ? String(h) : ""));
}

/** Gives each cell of a row its column name, so phones can show it beside the value (.rtable). */
export function labelCells(cells: ReactNode, labels: string[], prop: "data-label" | "colLabel" = "data-label"): ReactNode[] {
  return Children.toArray(cells).map((c, i) =>
    isValidElement(c) ? cloneElement(c as ReactElement<Record<string, unknown>>, { [c.type === "td" ? "data-label" : prop]: labels[i] ?? "" }) : c,
  );
}
