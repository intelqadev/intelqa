export const LEARNING_PREFERENCES = [
  {
    id: "visual",
    label: "Visual",
    description: "You often prefer to see relationships, layouts or worked steps.",
    technique: "Pair a worked answer with a quick sketch or concept map, then redraw it from memory.",
    revision: "Sketch a one-page map before attempting a timed paper.",
  },
  {
    id: "auditory",
    label: "Listening and discussion",
    description: "Talking an idea through or hearing it explained can help you engage.",
    technique: "Explain the idea aloud in your own words, then compare it with the checked answer explanation.",
    revision: "Teach a concept to a study partner or record a short voice note for yourself.",
  },
  {
    id: "reading",
    label: "Reading and writing",
    description: "Written structure, concise notes and self-testing may suit you.",
    technique: "Write a short summary, close your notes and recall the key points before checking them.",
    revision: "Turn a topic into a brief question-and-answer sheet and test yourself from memory.",
  },
  {
    id: "practical",
    label: "Practical and experiential",
    description: "Trying examples and learning by doing may help you get started.",
    technique: "Attempt a past question first, review the explanation, then try a similar question under a timer.",
    revision: "Use short timed practice sets and review each answer before moving on.",
  },
] as const;

export type LearningPreferenceId = (typeof LEARNING_PREFERENCES)[number]["id"];

type AnswerOption = {
  id: string;
  label: string;
  preference: LearningPreferenceId;
  tip?: string;
};

type AssessmentQuestion = {
  id: string;
  prompt: string;
  options: readonly AnswerOption[];
};

export const LEARNING_DNA_QUESTIONS: readonly AssessmentQuestion[] = [
  {
    id: "new-topic",
    prompt: "When a topic is new, what most often helps it click?",
    options: [
      { id: "diagram", label: "Seeing a diagram or a worked example laid out clearly", preference: "visual" },
      { id: "hear", label: "Hearing someone explain it and talking it through", preference: "auditory" },
      { id: "read", label: "Reading a clear, step-by-step explanation", preference: "reading" },
      { id: "try", label: "Trying an example myself and learning as I go", preference: "practical" },
    ],
  },
  {
    id: "explanation",
    prompt: "When reviewing a tricky answer, which approach would you choose first?",
    options: [
      { id: "annotated-visual", label: "Follow a diagram or annotated sequence of steps", preference: "visual" },
      { id: "discuss", label: "Hear the reasoning and explain it back in my own words", preference: "auditory" },
      { id: "written-walkthrough", label: "Read a written breakdown and highlight the key idea", preference: "reading" },
      { id: "similar-question", label: "Try a similar question and compare my working", preference: "practical" },
    ],
  },
  {
    id: "remember",
    prompt: "To remember an idea later, what are you most likely to do?",
    options: [
      { id: "draw", label: "Sketch a map, timeline or set of connections", preference: "visual" },
      { id: "say", label: "Say it aloud or explain it to someone", preference: "auditory" },
      { id: "summarise", label: "Write a short summary in my own words", preference: "reading" },
      { id: "apply", label: "Use it to solve a new example", preference: "practical" },
    ],
  },
  {
    id: "stuck",
    prompt: "If you get stuck on a question, what is a useful next step for you?",
    options: [
      { id: "see-steps", label: "Look at the steps or relationships in a visual form", preference: "visual" },
      { id: "talk-through", label: "Talk through what I know before looking again", preference: "auditory" },
      { id: "check-notes", label: "Read my notes and find the relevant rule", preference: "reading" },
      { id: "try-again", label: "Attempt a smaller example or a similar problem", preference: "practical" },
    ],
  },
  {
    id: "motivation",
    prompt: "What most helps you keep going in a study session?",
    options: [
      { id: "visible-progress", label: "Seeing a clear plan and progress taking shape", preference: "visual", tip: "Keep one visible weekly goal and mark each completed session." },
      { id: "study-partner", label: "Discussing ideas or teaching someone else", preference: "auditory", tip: "Try a short teach-back with a classmate after reviewing a topic." },
      { id: "checklist", label: "Working through a written checklist, one item at a time", preference: "reading", tip: "Break a large topic into a short written checklist." },
      { id: "challenge", label: "Taking on a small challenge and seeing how I do", preference: "practical", tip: "Start with a short question set and review what you learn from it." },
    ],
  },
  {
    id: "focus",
    prompt: "Which setup is most likely to help you concentrate?",
    options: [
      { id: "visual-plan", label: "A tidy workspace and a simple visual plan for the session", preference: "visual", tip: "Set up one clear cue for the task you want to finish." },
      { id: "quiet-or-audio", label: "A quiet space or a spoken recap I can focus on", preference: "auditory", tip: "Try a quiet, distraction-light block and say the key idea aloud at the end." },
      { id: "written-plan", label: "A written plan with notes close by", preference: "reading", tip: "Write down the next small task before you begin." },
      { id: "short-sprint", label: "A short practice sprint followed by a quick break", preference: "practical", tip: "Use a short practice block, then take a deliberate reset." },
    ],
  },
  {
    id: "revision",
    prompt: "When revising, which method do you naturally reach for?",
    options: [
      { id: "mind-map", label: "Redrawing a diagram, timeline or mind map", preference: "visual", tip: "Sketch the key links in a topic, then try recalling them without looking." },
      { id: "teach-back", label: "Explaining the idea aloud without reading", preference: "auditory", tip: "Try a short teach-back, then check any parts that were hard to explain." },
      { id: "flash-summary", label: "Making concise notes or question-and-answer cards", preference: "reading", tip: "Use brief prompts to test recall before rereading your notes." },
      { id: "timed-practice", label: "Solving practice questions under a timer", preference: "practical", tip: "Review each timed attempt and choose one topic to practise next." },
    ],
  },
  {
    id: "feedback",
    prompt: "What kind of feedback helps you decide what to do next?",
    options: [
      { id: "visual-feedback", label: "A clear view of which steps or topics need another look", preference: "visual", tip: "Mark one step or topic to revisit instead of trying to redo everything at once." },
      { id: "spoken-feedback", label: "Talking through why an answer works", preference: "auditory", tip: "Say the reasoning back in your own words before moving to the next question." },
      { id: "written-feedback", label: "A written explanation I can revisit", preference: "reading", tip: "Keep a short list of corrections and review it before your next practice set." },
      { id: "next-attempt", label: "A chance to apply the feedback to another question", preference: "practical", tip: "Use feedback immediately on one new question to check what stuck." },
    ],
  },
];

export type LearningDnaProfile = {
  scores: Record<LearningPreferenceId, number>;
  percentages: Record<LearningPreferenceId, number>;
  leading: LearningPreferenceId[];
  tips: string[];
  totalAnswers: number;
};

export function calculateLearningDna(answers: Record<string, string>): LearningDnaProfile {
  const scores = Object.fromEntries(LEARNING_PREFERENCES.map(({ id }) => [id, 0])) as Record<LearningPreferenceId, number>;
  const tips: string[] = [];
  let totalAnswers = 0;

  for (const question of LEARNING_DNA_QUESTIONS) {
    const option = question.options.find(({ id }) => id === answers[question.id]);
    if (!option) continue;
    scores[option.preference] += 1;
    totalAnswers += 1;
    if (option.tip && !tips.includes(option.tip)) tips.push(option.tip);
  }

  const highest = Math.max(...Object.values(scores));
  const leading = totalAnswers
    ? LEARNING_PREFERENCES.filter(({ id }) => scores[id] > 0 && highest - scores[id] <= 1).map(({ id }) => id)
    : [];
  const percentages = Object.fromEntries(
    LEARNING_PREFERENCES.map(({ id }) => [id, totalAnswers ? Math.round((scores[id] / totalAnswers) * 100) : 0]),
  ) as Record<LearningPreferenceId, number>;

  return { scores, percentages, leading, tips, totalAnswers };
}
