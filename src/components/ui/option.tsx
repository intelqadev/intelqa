"use client";
import { Icon } from "./icon";
import { MathText } from "./math-text";

/**
 * Answer option, as in "Control states / X2 Answer states". The option you tap fills with sky.
 * Right and wrong only appear after marking, always with an icon and words, never colour alone.
 *
 * - default: white, grey border; hover (desktop) greys it; pressed tints it sky.
 * - selected ("Chosen"): sky fill, navy letter disc.
 * - locked: faded while submitting.
 * - correct ("Right answer"), picked (right, and you picked it), wrong ("You picked this"),
 *   blank (the right answer to one you left: "You left this"), likely (unchecked key: "Likely answer").
 * - dim: other options in review, faded.
 */
export type OptionState = "default" | "selected" | "locked" | "correct" | "picked" | "wrong" | "blank" | "likely" | "dim";

const ROW: Record<OptionState, string> = {
  default: "border-[1.5px] border-line bg-surface hover:border-ink3 hover:bg-raised active:border-sky active:bg-sky-tint",
  selected: "border-[1.5px] border-sky bg-sky text-navy",
  locked: "border-[1.5px] border-line bg-surface opacity-50",
  correct: "border-2 border-ok bg-ok-tint",
  picked: "border-2 border-ok bg-ok-tint",
  blank: "border-2 border-ok bg-ok-tint",
  likely: "border-2 border-ok bg-ok-tint",
  wrong: "border-2 border-bad bg-bad-tint",
  dim: "border-[1.5px] border-line bg-surface opacity-60",
};

const WORDS: Partial<Record<OptionState, string>> = {
  correct: "Right answer",
  picked: "Right answer",
  blank: "You left this",
  likely: "Likely answer",
  wrong: "You picked this",
};

export function Option({
  letter,
  text,
  state = "default",
  tag,
  onClick,
  disabled,
}: {
  letter: string;
  text: string;
  state?: OptionState;
  /** Overrides the words on the right; null hides them. */
  tag?: string | null;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const marked = state === "correct" || state === "picked" || state === "blank" || state === "likely" || state === "wrong";
  const words = tag === undefined ? WORDS[state] : tag;
  const good = state !== "wrong";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      role={onClick ? "radio" : undefined}
      aria-checked={onClick ? state === "selected" : undefined}
      className={`flex min-h-[60px] w-full items-center gap-4 rounded-[16px] py-3 pr-4 pl-4 text-left transition-colors duration-[120ms] focus-visible:outline-offset-[3px] disabled:cursor-default ${ROW[state]}`}
    >
      {marked ? (
        <span className={`flex h-8 w-8 flex-none items-center justify-center rounded-full ${good ? "bg-ok" : "bg-bad"}`} aria-hidden>
          <Icon name={good ? "check" : "cross"} size={17} weight={2.4} color="#FFFFFF" />
        </span>
      ) : (
        <span
          className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-[14px] font-bold ${
            state === "selected" ? "bg-navy text-white" : state === "locked" || state === "dim" ? "border-2 border-ink4 text-ink4" : "border-2 border-ink text-ink"
          }`}
        >
          {letter}
        </span>
      )}
      <span className={`min-w-0 flex-1 text-[17px] leading-snug ${state === "selected" ? "text-navy" : "text-ink"}`} style={{ textWrap: "pretty" }}>
        <span className="sr-only">{letter}. </span>
        <MathText text={text} />
      </span>
      {words && (
        <span className={`flex-none text-[15px] font-bold ${good ? "text-ok-text" : "text-bad-text"}`}>
          {words}
        </span>
      )}
    </Tag>
  );
}
