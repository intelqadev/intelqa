/** Flashcard rules shared by the API and the app: when a card comes back after each grade. */

export const GRADES = ["again", "hard", "good", "easy"] as const;
export type Grade = (typeof GRADES)[number];

/** New cards a student meets per course per day. Cards that are due are never held back. */
export const NEW_CARDS_PER_DAY = 20;
/** Most cards sent to the phone in one go. */
export const CARD_SESSION_MAX = 100;

const START_EASE = 2.5;
const MIN_EASE = 1.3;
/** Nothing disappears for longer than this, so every card returns at least once or twice in a semester. */
export const MAX_INTERVAL_DAYS = 60;
/** Minutes until a card still being learned comes back. */
const LEARN_MINUTES = { again: 1, hard: 10 } as const;

/** `reviews` is also the version number: a grade only counts if it was given to the state the student saw. */
export type CardState = { ease: number; intervalDays: number; reviews: number; lapses: number };
export type Scheduled = CardState & { dueAt: Date };

const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 864e5;

/** 00:00 in Lagos, `days` days from now, so tomorrow's cards are ready in the morning. */
function lagosMidnightIn(days: number, now: Date) {
  const local = now.getTime() + LAGOS_OFFSET_MS;
  return new Date(Math.floor(local / DAY_MS) * DAY_MS + days * DAY_MS - LAGOS_OFFSET_MS);
}

/**
 * Spaced repetition in the SM-2 family. A card is learned in today's session until it's graded Good
 * or Easy; after that the gap grows by its ease each time, and Again brings it back to today.
 */
export function schedule(prev: CardState | null, grade: Grade, now = new Date()): Scheduled {
  const state = prev ?? { ease: START_EASE, intervalDays: 0, reviews: 0, lapses: 0 };
  const reviews = state.reviews + 1;
  const learning = state.intervalDays === 0;
  let { ease, lapses } = state;

  if (grade === "again" || (learning && grade === "hard")) {
    if (!learning) {
      ease = Math.max(MIN_EASE, ease - 0.2);
      lapses++;
    }
    return { ease, lapses, reviews, intervalDays: 0, dueAt: new Date(now.getTime() + LEARN_MINUTES[grade] * 60_000) };
  }

  let days: number;
  if (learning) {
    days = grade === "easy" ? 4 : 1;
  } else {
    const hard = Math.max(state.intervalDays + 1, Math.round(state.intervalDays * 1.2));
    const good = Math.max(hard + 1, Math.round(state.intervalDays * ease));
    const easy = Math.max(good + 1, Math.round(state.intervalDays * ease * 1.3));
    days = grade === "hard" ? hard : grade === "good" ? good : easy;
    if (grade === "hard") ease = Math.max(MIN_EASE, ease - 0.15);
    if (grade === "easy") ease += 0.15;
  }
  days = Math.min(MAX_INTERVAL_DAYS, days);
  return { ease, lapses, reviews, intervalDays: days, dueAt: lagosMidnightIn(days, now) };
}

/** "1 min", "4 days": what each grade button promises. */
export function intervalLabel(s: Scheduled, now = new Date()) {
  if (s.intervalDays) return `${s.intervalDays} day${s.intervalDays === 1 ? "" : "s"}`;
  return `${Math.max(1, Math.round((s.dueAt.getTime() - now.getTime()) / 60_000))} min`;
}

const CLOZE = /\[\[([\s\S]+?)\]\]/g;
export const hasCloze = (front: string) => /\[\[[\s\S]+?\]\]/.test(front);
/** The sentence with its hidden part blanked out, or filled back in. */
export const clozeText = (front: string, shown: boolean) => front.replace(CLOZE, (_, hidden: string) => (shown ? hidden : "_____"));
export const clozeAnswer = (front: string) => [...front.matchAll(CLOZE)].map((m) => m[1]).join(", ");
