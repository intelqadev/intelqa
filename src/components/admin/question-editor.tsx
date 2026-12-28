"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { MathText } from "@/components/ui/math-text";
import { LETTERS } from "@/shared/game";
import { Field, Select, areaCls } from "./kit";
import { Tag } from "@/components/ui/kit";

export type AdminQuestion = {
  id: string;
  text: string;
  options: string[];
  correctOption: number | null;
  answerVerified: boolean;
  explanation: string | null;
  trap: string | null;
  workedSteps: string[] | null;
  topicId: string | null;
  difficulty: "easy" | "medium" | "hard";
  status: "draft" | "approved" | "hidden";
  flags: string[];
  confidence: number | null;
  imageUrl: string | null;
  imageAlt: string | null;
  hasDiagram: boolean;
  repeatOfId: string | null;
  sourcePage: number | null;
  sourceNumber: number | null;
  sourceBox?: { x: number; y: number; w: number; h: number } | null;
};

type Patch = Partial<Pick<AdminQuestion, "text" | "options" | "correctOption" | "explanation" | "trap" | "workedSteps" | "topicId" | "difficulty" | "repeatOfId">> & { approve?: boolean };

/**
 * K9 / K14: edit, verify and approve one question. Render with key={q.id} so switching questions
 * resets it. Tap a letter to make that option the answer; the answer row turns green (review) or
 * sky (bank, `keyTone="sky"`), and says "Answer" so it never relies on colour alone.
 */
export function QuestionEditor({
  q,
  topics,
  onSaved,
  onCrop,
  onSkip,
  approveLabel = "Verify and approve",
  keyTone = "ok",
  note,
}: {
  q: AdminQuestion;
  topics: { id: string; name: string }[];
  onSaved: (q: AdminQuestion, approved: boolean) => void;
  onCrop?: () => void;
  onSkip?: () => void;
  approveLabel?: string;
  keyTone?: "ok" | "sky";
  /** Grey line under the fields, e.g. "Changing the answer re-marks every past test…". */
  note?: string;
}) {
  const [text, setText] = useState(q.text);
  const [options, setOptions] = useState(q.options);
  const [key, setKey] = useState<number | null>(q.correctOption);
  const [explanation, setExplanation] = useState(q.explanation ?? "");
  const [trap, setTrap] = useState(q.trap ?? "");
  const [steps, setSteps] = useState((q.workedSteps ?? []).join("\n"));
  const [topicId, setTopicId] = useState(q.topicId ?? "");
  const [difficulty, setDifficulty] = useState(q.difficulty);
  const [busy, setBusy] = useState<"save" | "approve" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const aiKey = !q.answerVerified && q.flags.some((f) => /AI suggested|No key/i.test(f));

  async function save(approve: boolean) {
    setBusy(approve ? "approve" : "save");
    setErr(null);
    const patch: Patch = {
      text: text.trim(),
      options: options.map((o) => o.trim()).filter(Boolean),
      correctOption: key,
      explanation: explanation.trim() || null,
      trap: trap.trim() || null,
      workedSteps: steps.trim() ? steps.split("\n").map((s) => s.trim()).filter(Boolean) : null,
      topicId: topicId || null,
      difficulty,
      ...(approve ? { approve: true } : {}),
    };
    try {
      const r = await api<{ question: AdminQuestion; regrade: { attempts: number; students: number } | null }>(`/admin/questions/${q.id}`, { method: "PATCH", body: patch });
      onSaved(r.question, approve);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(null);
    }
  }

  const keyRow = keyTone === "sky" ? "bg-sky text-navy" : "border-2 border-ok bg-ok-tint";

  return (
    <div className="flex flex-col gap-4">
      <Field label="Question" hint={text.includes("$") ? <span>Preview: <MathText text={text} /></span> : undefined}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className={`${areaCls} min-h-[52px] py-3`} />
      </Field>
      <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="Options. Tap a letter to make it the answer">
        {options.map((o, i) => {
          const on = key === i;
          return (
            <div key={i} className={`flex min-h-[56px] items-center gap-3 rounded-[14px] px-3 transition-colors duration-[120ms] ${on ? keyRow : "border-[1.5px] border-line bg-surface"}`}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={`Make ${LETTERS[i]} the answer`}
                onClick={() => setKey(i)}
                className={`flex h-9 w-9 flex-none items-center justify-center rounded-full text-[13px] font-bold ${
                  on ? (keyTone === "sky" ? "bg-navy text-white" : "bg-ok text-white") : "border-[1.5px] border-ink text-ink hover:bg-raised"
                }`}
              >
                {on && keyTone === "ok" ? <Icon name="check" size={18} weight={2.6} /> : LETTERS[i]}
              </button>
              <input
                value={o}
                onChange={(e) => setOptions(options.map((x, n) => (n === i ? e.target.value : x)))}
                aria-label={`Option ${LETTERS[i]}`}
                className="h-12 min-w-0 flex-1 bg-transparent text-[16px] outline-none"
              />
              {on && <span className={`text-[14px] font-bold ${keyTone === "sky" ? "text-navy" : "text-ok-text"}`}>{aiKey ? "AI pick" : "Answer"}</span>}
              {options.length > 2 && !on && (
                <button
                  type="button"
                  aria-label={`Remove option ${LETTERS[i]}`}
                  onClick={() => { setOptions(options.filter((_, n) => n !== i)); if (key != null && key > i) setKey(key - 1); }}
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-ink3 hover:bg-raised"
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </div>
          );
        })}
        {options.length < 5 && (
          <button type="button" onClick={() => setOptions([...options, ""])} className="flex h-11 items-center gap-1.5 self-start text-[14px] font-bold text-ink">
            <Icon name="plus" size={16} />Add option {LETTERS[options.length]}
          </button>
        )}
      </div>
      {aiKey && (
        <Tag tone="warn" icon="sparkle">Unverified: the paper had no key, so this is the AI&apos;s pick. Kept out of exams until you verify it.</Tag>
      )}
      <Field label="Explanation">
        <textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} rows={2} placeholder="Three to six short sentences" className={areaCls} />
      </Field>
      <Field label="Why the usual wrong answer is wrong">
        <textarea value={trap} onChange={(e) => setTrap(e.target.value)} rows={1} placeholder="Optional" className={areaCls} />
      </Field>
      <Field label="Worked steps, one per line">
        <textarea value={steps} onChange={(e) => setSteps(e.target.value)} rows={2} placeholder="Optional, for calculations" className={areaCls} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Topic">
          <Select value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            <option value="">No topic</option>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <Field label="Difficulty">
          <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as AdminQuestion["difficulty"])}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </Select>
        </Field>
      </div>
      {(q.imageUrl || onCrop) && (
        <div className="flex flex-wrap items-center gap-3">
          {q.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={q.imageUrl} alt={q.imageAlt ?? ""} className="h-16 rounded-[10px] border border-line bg-white p-1" />
          ) : null}
          {onCrop && <Button kind="secondary" size="sm" icon="crop" onClick={onCrop}>{q.imageUrl ? "Replace figure" : "Attach a figure"}</Button>}
        </div>
      )}
      {note && <p className="text-[14px] text-ink2">{note}</p>}
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex flex-wrap items-center gap-2.5">
        <Button size="md" className="h-12" loading={busy === "approve"} working="Saving" disabled={key == null || !explanation.trim()} onClick={() => save(true)}>{approveLabel}</Button>
        <Button kind="secondary" size="md" className="h-12" loading={busy === "save"} working="Saving" onClick={() => save(false)}>Save draft</Button>
        {onSkip && <Button kind="quiet" size="md" className="h-12" onClick={onSkip}>Skip</Button>}
      </div>
    </div>
  );
}
