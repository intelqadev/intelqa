"use client";
import { MathText } from "./ui/math-text";

/** A flashcard's front. On a cloze card the hidden part is a blank until it's shown. */
export function CardFront({ kind, front, shown }: { kind: "basic" | "cloze"; front: string; shown: boolean }) {
  if (kind === "basic") return <MathText text={front} />;
  // Odd pieces are what was inside the [[ ]].
  return (
    <>
      {front.split(/\[\[([\s\S]+?)\]\]/).map((piece, i) =>
        i % 2 === 0 ? (
          <MathText key={i} text={piece} />
        ) : shown ? (
          <mark key={i} className="rounded bg-hl-tint px-1 text-ink"><MathText text={piece} /></mark>
        ) : (
          <span key={i} role="img" aria-label="blank" className="inline-block h-[1em] w-16 rounded-sm border-b-2 border-accent bg-accent-tint align-text-bottom" />
        ),
      )}
    </>
  );
}
