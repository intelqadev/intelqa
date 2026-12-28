import { CONTACT, FAQ, LINKS } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Accordion, BTN, Cta, PageHero, Section } from "@/components/site/ui";

export const metadata = pageMeta(
  "/faq",
  "Questions and answers · IntelQA",
  "Answers about IntelQA for students, paying for Premium, offline practice, tutorial centres and privacy.",
);

export default function FaqPage() {
  return (
    <SiteShell current="/faq">
      <PageHero label="FAQ" ghost="FAQ" title="Questions and answers" intro="The things students, parents and centres ask us most. Can't find yours? Write to us.">
        {FAQ.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="s-btn inline-flex h-11 items-center rounded-full border-[1.5px] border-line bg-surface px-5 text-[15px] font-bold text-ink hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
            {g.group}
          </a>
        ))}
      </PageHero>

      {FAQ.map((g) => (
        <Section key={g.id} id={g.id} title={g.group} className="!py-10 lg:!py-12">
          <Accordion items={g.items} />
        </Section>
      ))}

      <Cta title="Still have a question?" body={`Email ${CONTACT.hello}. ${CONTACT.responseTime}`}>
        <a href={LINKS.contact} className={BTN.navy}>Contact us</a>
        <a href={LINKS.book} className={BTN.white}>Book a session</a>
      </Cta>
    </SiteShell>
  );
}
