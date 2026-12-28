import { CONTACT, LINKS, TEAM } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { BTN, PageHero, Section } from "@/components/site/ui";

export const metadata = pageMeta(
  "/team",
  "The team · IntelQA",
  "The people who build IntelQA and check every question: product, engineering, content and quality, and partnerships.",
);

/** Brand tile colours, in turn, for members without a photo. Fixed colours: they read in both themes. */
const TILES = ["bg-sky", "bg-mint", "bg-sun", "bg-[#ffc2b0]"];

export default function Team() {
  const jobs = `mailto:${CONTACT.jobs}?subject=${encodeURIComponent("Working with IntelQA")}`;
  return (
    <SiteShell current="/team">
      <PageHero
        label="The team"
        ghost="Team"
        title="The people behind IntelQA"
        intro="A small team of builders, course reps and tutors. Some of us write the code; some of us check every question before you see it."
      />

      <Section id="people" title="Who we are">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-reveal="stagger">
          {TEAM.map((m, i) => (
            <li key={`${m.role}-${i}`} className="s-tile flex flex-col gap-4 p-5">
              {m.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- small static photos; no optimiser needed
                <img src={m.photo} alt={`${m.name}, ${m.role}`} width={400} height={400} loading="lazy" className="aspect-[4/3] w-full rounded-[20px] object-cover" />
              ) : (
                <span className={`s-chip flex aspect-[4/3] w-full items-center justify-center rounded-[22px] ${TILES[i % TILES.length]}`} aria-hidden>
                  <span className="text-[72px] font-[750] tracking-[-0.05em] text-navy">{m.initials}</span>
                </span>
              )}
              <div className="flex flex-col gap-1.5 px-1 pb-1">
                <span className="text-[14px] font-bold text-ink3">{m.role}</span>
                <h3 className="text-[22px] font-bold text-ink">{m.name}</h3>
                <p className="text-[16px] leading-relaxed text-ink2">{m.bio}</p>
                {m.link && (
                  <a href={m.link} rel="noopener" target="_blank" className="self-start pt-1 text-[15px] font-bold text-ink underline underline-offset-4">
                    Profile
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="work-with-us">
        <div className="grid gap-8 rounded-[32px] bg-sky p-7 text-navy md:p-12 lg:grid-cols-[1.3fr_1fr] lg:items-center lg:rounded-[44px] lg:p-20" data-reveal="scale">
          <div className="flex flex-col gap-4">
            <h2 className="text-[38px] leading-[1.02] font-[750] tracking-[-0.045em] lg:text-[60px]">Work with us</h2>
            <p className="text-[18px] leading-relaxed">
              We are always glad to hear from course reps who want to bring their department&apos;s past papers on board, tutors who can check questions in their subject, and students who want to be campus ambassadors.
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <a href={jobs} className={BTN.navy}>Email {CONTACT.jobs}</a>
            <a href={LINKS.book} className={BTN.white}>Book a session</a>
          </div>
        </div>
      </Section>
    </SiteShell>
  );
}
