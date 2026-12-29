"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { BTN, Section } from "./ui";
import {
  calculateLearningDna,
  LEARNING_DNA_QUESTIONS,
  LEARNING_PREFERENCES,
} from "./learning-dna";

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

function PreferenceCard({ preference, score, percentage, featured }: { preference: (typeof LEARNING_PREFERENCES)[number]; score: number; percentage: number; featured: boolean }) {
  return (
    <div className={`rounded-[18px] border p-4 transition-colors duration-200 ${featured ? "border-ink bg-sky-tint" : "border-line bg-surface"}`}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex flex-col gap-1">
          <strong className="text-[15px] font-bold text-ink">{preference.label}</strong>
          <span className="text-[13px] leading-relaxed text-ink2">{preference.description}</span>
        </span>
        <span className="flex-none rounded-full bg-raised px-2.5 py-1 text-[12px] font-bold text-ink2">{score} of 8</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label={`${preference.label} response share`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentage}>
        <span className="block h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}

export function LearningDnaAssessment({ startHref }: { startHref: string }) {
  const [phase, setPhase] = useState<"intro" | "questions" | "results">("intro");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const question = LEARNING_DNA_QUESTIONS[questionIndex];
  const selected = answers[question?.id];
  const profile = phase === "results" ? calculateLearningDna(answers) : null;
  const leading = profile?.leading ?? [];

  useEffect(() => {
    if (phase === "questions") questionHeading.current?.focus();
    if (phase === "results") resultHeading.current?.focus();
  }, [phase, questionIndex]);

  function begin() {
    setError("");
    setPhase("questions");
  }

  function goBack() {
    setError("");
    if (questionIndex === 0) setPhase("intro");
    else setQuestionIndex((index) => index - 1);
  }

  function continueAssessment() {
    if (!selected) {
      setError("Choose one answer to continue.");
      return;
    }
    setError("");
    if (questionIndex === LEARNING_DNA_QUESTIONS.length - 1) {
      setPhase("results");
      return;
    }
    setQuestionIndex((index) => index + 1);
  }

  function retake() {
    setAnswers({});
    setQuestionIndex(0);
    setError("");
    setPhase("intro");
  }

  return (
    <Section
      id="learning-dna"
      label="A study approach that fits you"
      title="Discover your Learning DNA."
      intro="Everyone has a unique way of approaching learning. Take a quick assessment to discover your learning preferences and get recommendations that can help you study more effectively."
    >
      <div className="mx-auto max-w-[920px] rounded-[26px] border border-line bg-surface p-5 shadow-[0_18px_48px_-36px_rgba(12,41,71,0.5)] sm:p-8" data-reveal="up">
        {phase === "intro" && (
          <div className="grid gap-7 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="flex flex-col gap-4">
              <span className="flex h-12 w-12 items-center justify-center rounded-[15px] bg-sky text-navy"><Icon name="sparkle" size={24} /></span>
              <h3 className="text-[23px] leading-tight font-bold tracking-[-0.025em] text-ink">A useful starting point, not a label.</h3>
              <p className="max-w-[620px] text-[15px] leading-relaxed text-ink2">
                Your answers can help you choose a study method to try. Combine that approach with a timed IntelQA paper, checked explanations or a daily challenge to turn a preference into a steady practice habit. This assessment does not change your app settings or automatically personalise your account.
              </p>
              <p className="text-[13px] font-semibold text-ink3">2–3 minutes. Quick, engaging and personalised.</p>
            </div>
            <button type="button" onClick={begin} className={`${BTN.primary} w-full sm:w-auto ${focus}`}>
              Discover My Learning DNA <Icon name="arrowR" size={18} />
            </button>
          </div>
        )}

        {phase === "questions" && question && (
          <div>
            <div className="mb-6 flex items-center justify-between gap-4">
              <p className="text-[13px] font-bold text-ink2">Question {questionIndex + 1} of {LEARNING_DNA_QUESTIONS.length}</p>
              <p className="text-[13px] text-ink3">Your current preferences</p>
            </div>
            <div className="mb-7 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Assessment progress" aria-valuemin={1} aria-valuemax={LEARNING_DNA_QUESTIONS.length} aria-valuenow={questionIndex + 1}>
              <span className="block h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${((questionIndex + 1) / LEARNING_DNA_QUESTIONS.length) * 100}%` }} />
            </div>

            <div role="group" aria-labelledby={`question-${question.id}`}>
              <h3 ref={questionHeading} tabIndex={-1} className="mb-5 text-[22px] leading-tight font-bold tracking-[-0.02em] text-ink focus-visible:outline-none sm:text-[26px]">
                <span id={`question-${question.id}`}>{question.prompt}</span>
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {question.options.map((option, index) => {
                  const on = selected === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setAnswers((previous) => ({ ...previous, [question.id]: option.id }));
                        setError("");
                      }}
                      className={`group flex min-h-[76px] items-start gap-3 rounded-[16px] border p-4 text-left transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none ${focus} ${on ? "border-ink bg-sky-tint" : "border-line bg-bg hover:border-ink2"}`}
                    >
                      <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full border text-[12px] font-bold ${on ? "border-ink bg-ink text-white" : "border-line text-ink3"}`}>
                        {on ? <Icon name="check" size={15} weight={2.5} /> : String.fromCharCode(65 + index)}
                      </span>
                      <span className="pt-0.5 text-[14px] leading-relaxed font-semibold text-ink">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={goBack} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-bold text-ink2 hover:bg-raised ${focus}`}>
                <Icon name="chevL" size={17} /> Back
              </button>
              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                {error && <p className="text-[13px] font-semibold text-bad-text" role="alert">{error}</p>}
                <button type="button" onClick={continueAssessment} disabled={!selected} className={`${BTN.primary} w-full sm:w-auto ${!selected ? "cursor-not-allowed opacity-50" : ""} ${focus}`}>
                  {questionIndex === LEARNING_DNA_QUESTIONS.length - 1 ? "See my results" : "Continue"}
                  <Icon name="arrowR" size={18} />
                </button>
              </div>
            </div>
            {!selected && <p className="mt-3 text-right text-[12px] text-ink3">Choose one answer to continue.</p>}
          </div>
        )}

        {phase === "results" && profile && (
          <div>
            <div className="flex flex-col gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-[15px] bg-sky text-navy"><Icon name="chart" size={23} /></span>
              <h3 ref={resultHeading} tabIndex={-1} className="text-[25px] leading-tight font-bold tracking-[-0.025em] text-ink focus-visible:outline-none sm:text-[30px]">
                Your preferences, in this snapshot
              </h3>
              <p className="max-w-[700px] text-[15px] leading-relaxed text-ink2">
                Across {profile.totalAnswers} answers, your responses leaned most toward {leading.map((id) => LEARNING_PREFERENCES.find((item) => item.id === id)?.label).filter(Boolean).join(" and ")}. These are approaches you said you would currently choose—not measures of your ability.
              </p>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {LEARNING_PREFERENCES.map((preference) => (
                <PreferenceCard
                  key={preference.id}
                  preference={preference}
                  score={profile.scores[preference.id]}
                  percentage={profile.percentages[preference.id]}
                  featured={leading.includes(preference.id)}
                />
              ))}
            </div>

            <div className="mt-8 grid gap-8 lg:grid-cols-2">
              <section aria-labelledby="dna-techniques">
                <h4 id="dna-techniques" className="mb-3 text-[17px] font-bold text-ink">Study techniques to try</h4>
                <ul className="flex flex-col gap-3">
                  {LEARNING_PREFERENCES.filter((preference) => leading.includes(preference.id)).map((preference) => (
                    <li key={preference.id} className="rounded-[16px] bg-raised p-4">
                      <strong className="text-[14px] font-bold text-ink">{preference.label}</strong>
                      <p className="mt-1 text-[14px] leading-relaxed text-ink2">{preference.technique}</p>
                      <p className="mt-2 text-[13px] leading-relaxed text-ink3"><span className="font-bold text-ink2">Revision idea: </span>{preference.revision}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="dna-personal-tips">
                <h4 id="dna-personal-tips" className="mb-3 text-[17px] font-bold text-ink">Small next steps from your answers</h4>
                <ul className="flex flex-col gap-2">
                  {profile.tips.slice(0, 3).map((tip) => (
                    <li key={tip} className="flex gap-2.5 rounded-[14px] border border-line p-3.5 text-[14px] leading-relaxed text-ink2">
                      <Icon name="check" size={17} className="mt-0.5 flex-none text-ink" />
                      {tip}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-[16px] bg-sky-tint p-4">
                  <h4 className="text-[14px] font-bold text-ink">IntelQA features to explore</h4>
                  <ul className="mt-2 flex flex-col gap-1.5 text-[14px] leading-relaxed text-ink2">
                    <li><strong className="font-bold text-ink">Timed past papers:</strong> practise under a CBT clock.</li>
                    <li><strong className="font-bold text-ink">Checked explanations:</strong> review why an answer works.</li>
                    <li><strong className="font-bold text-ink">Daily challenge and streaks:</strong> build a steady practice rhythm.</li>
                  </ul>
                  <p className="mt-3 text-[13px] leading-relaxed text-ink2">
                    Choose a study approach to try, then practise with an IntelQA question set. This assessment does not alter your account or automatically change what the app recommends.
                  </p>
                </div>
              </section>
            </div>

            <p className="mt-6 rounded-[14px] border border-line px-4 py-3 text-[13px] leading-relaxed text-ink3">
              Your Learning DNA reflects your current learning preferences, not a fixed ability or scientific diagnosis. You can learn effectively through multiple approaches.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a href={startHref} className={`${BTN.primary} ${focus}`}>Start Learning with IntelQA <Icon name="arrowR" size={18} /></a>
              <button type="button" onClick={retake} className={`${BTN.secondary} ${focus}`}>Retake Assessment <Icon name="refresh" size={17} /></button>
            </div>
          </div>
        )}
      </div>
    </Section>
  );
}
