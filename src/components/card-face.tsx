"use client";
import { MathText } from "./ui/math-text";

/** A flashcard's front. On a fill-the-gap card the hidden part is a line until it's shown. */
export function CardFront({ kind, front, shown }: { kind: "basic" | "cloze"; front: string; shown: boolean }) {
  if (kind === "basic") return <MathText text={front} />;
  // Odd pieces are what was inside the [[ ]].
  return (
    <>
      {front.split(/\[\[([\s\S]+?)\]\]/).map((piece, i) =>
        i % 2 === 0 ? (
          <MathText key={i} text={piece} />
        ) : shown ? (
          <span key={i} className="border-b-[3px] border-current"><MathText text={piece} /></span>
        ) : (
          <span key={i} role="img" aria-label="blank" className="mx-1 inline-block h-[0.9em] w-[2.4em] border-b-[3px] border-current align-baseline" />
        ),
      )}
    </>
  );
}
