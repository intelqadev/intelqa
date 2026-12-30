import { Icon } from "@/components/ui/icon";
import { Section } from "./ui";

const week = ["M", "T", "W", "T", "F", "S", "S"];

function Metric({ label, value, note, icon }: { label: string; value: string; note: string; icon: "bolt" | "flame" | "target" }) {
  return (
    <div className="flex min-w-0 flex-1 items-start gap-3 rounded-[18px] border border-line bg-surface p-4">
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[12px] bg-sky-tint text-navy">
        <Icon name={icon} size={19} />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-[13px] font-semibold text-ink3">{label}</span>
        <strong className="text-[20px] leading-none font-bold text-ink">{value}</strong>
        <span className="text-[12px] text-ink2">{note}</span>
      </span>
    </div>
  );
}

export function GamifiedLearning({ title = "Learning should feel like progress, not pressure." }: { title?: string }) {
  return (
    <Section
      id="gamified-learning"
      label="Progress that feels good"
      title={title}
      intro="Turn your study sessions into exciting milestones. Earn rewards, build consistency, challenge yourself and celebrate every improvement with IntelQA."
    >
      <div className="grid gap-8 xl:grid-cols-[0.85fr_1.15fr] xl:items-center">
        <div className="flex flex-col gap-6" data-reveal="up">
          <p className="max-w-[510px] text-[16px] leading-relaxed text-ink2">
            Small, visible milestones make it easier to notice the work you put in. A practice session can move a weekly goal forward, build a streak and bring a new achievement within reach.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            {[
              { icon: "target" as const, title: "A goal you can see", copy: "Track study sessions against a weekly target." },
              { icon: "award" as const, title: "Milestones worth celebrating", copy: "Recognise effort across subjects and practice." },
            ].map((item) => (
              <li key={item.title} className="flex items-start gap-3 rounded-[16px] border border-line bg-surface p-4">
                <Icon name={item.icon} size={20} className="mt-0.5 flex-none text-ink2" />
                <span className="flex flex-col gap-1">
                  <strong className="text-[15px] font-bold text-ink">{item.title}</strong>
                  <span className="text-[14px] leading-relaxed text-ink3">{item.copy}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div
          role="img"
          aria-label="Demonstration dashboard with 1,250 XP, Learning Explorer level, a seven-day streak, a five-of-seven weekly goal, twelve completed challenges, and a Mathematics Master badge. All figures are illustrative."
          className="rounded-[28px] border border-line bg-surface p-4 shadow-[0_20px_60px_-40px_rgba(12,41,71,0.5)] sm:p-6"
          data-reveal="up"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
            <div className="flex flex-col gap-1">
              <span className="text-[12px] font-bold tracking-[0.12em] text-ink3 uppercase">Your learning journey</span>
              <strong className="text-[20px] font-bold text-ink">A little progress, every day</strong>
            </div>
            <span className="rounded-full border border-line bg-raised px-3 py-1.5 text-[11px] font-bold tracking-wide text-ink3 uppercase">Demo data</span>
          </div>

          <div className="rounded-[22px] bg-navy p-5 text-white sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-[15px] bg-white/10 text-sky">
                  <Icon name="trophy" size={24} />
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[13px] text-white/70">Current level</span>
                  <strong className="text-[18px] font-bold">Learning Explorer</strong>
                </span>
              </div>
              <div className="text-left sm:text-right">
                <strong className="text-[28px] leading-none font-bold tabular-nums">1,250</strong>
                <span className="ml-2 text-[14px] font-semibold text-white/75">XP points</span>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-7 gap-2" aria-label="Illustrative seven-day study streak">
              {week.map((day, index) => (
                <span key={`${day}-${index}`} className="flex flex-col items-center gap-1.5">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full ${index === 6 ? "bg-sun text-navy" : "bg-sky text-navy"}`}>
                    {index < 6 ? <Icon name="check" size={15} weight={2.5} /> : <Icon name="flame" size={15} />}
                  </span>
                  <span className="text-[11px] text-white/60">{day}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Metric label="Current streak" value="7 days" note="A steady study rhythm" icon="flame" />
            <Metric label="Challenges completed" value="12" note="Across your practice" icon="bolt" />
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-[18px] border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-[14px] font-bold text-ink"><Icon name="target" size={17} /> Weekly goal</span>
                <strong className="text-[14px] font-bold text-ink">5 of 7</strong>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-raised" role="progressbar" aria-label="Illustrative weekly study goal" aria-valuemin={0} aria-valuemax={7} aria-valuenow={5}>
                <span className="block h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(5 / 7) * 100}%` }} />
              </div>
              <p className="mt-2 text-[12px] text-ink3">Two more sessions to reach your goal</p>
            </div>
            <div className="flex items-center gap-3 rounded-[18px] border border-line bg-surface p-4 transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-sun text-navy">
                <Icon name="award" size={22} />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-[12px] font-semibold text-ink3">Achievement</span>
                <strong className="text-[14px] leading-tight font-bold text-ink">Mathematics Master</strong>
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-4 rounded-[18px] bg-raised px-4 py-3.5">
            <span className="flex items-center gap-2 text-[13px] font-bold text-ink"><Icon name="calculator" size={17} /> Daily learning challenge</span>
            <span className="text-right text-[13px] text-ink2">Mathematics · 8 of 10 questions</span>
          </div>
          <p className="px-1 pt-3 text-[12px] leading-relaxed text-ink3">Illustrative preview only — these are not live user records or account progress.</p>
        </div>
      </div>
    </Section>
  );
}
