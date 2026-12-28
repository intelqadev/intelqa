import { CONTACT, LINKS, SOCIALS } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Arrow, BTN, PageHero, Section } from "@/components/site/ui";
import { Icon, type Glyph } from "@/components/ui/icon";

export const metadata = pageMeta("/contact", "Contact · IntelQA", "Write to the IntelQA team, or book a session for your tutorial centre, school or family.");

export default function Contact() {
  const socials = SOCIALS.filter((s) => s.href);
  const rows: { glyph: Glyph; title: string; body: string; email: string; subject: string }[] = [
    { glyph: "mail", title: "General questions", body: "Anything about IntelQA.", email: CONTACT.hello, subject: "Hello IntelQA" },
    { glyph: "info", title: "Help with the app", body: "Sign-in, payments, a question that looks wrong.", email: CONTACT.support, subject: "Help with IntelQA" },
    { glyph: "building", title: "Centres, schools and ambassadors", body: "Partnerships and setting up your centre or department.", email: CONTACT.partners, subject: "Partnering with IntelQA" },
  ];
  return (
    <SiteShell current="/contact">
      <PageHero label="Contact" ghost="Contact" title="Talk to a person" intro={CONTACT.responseTime}>
        <a href={LINKS.book} className={BTN.primary}>Book a session <Arrow /></a>
        <a href={`mailto:${CONTACT.hello}`} className={BTN.secondary}>{CONTACT.hello}</a>
      </PageHero>

      <Section id="email" title="Write to us">
        <ul className="grid gap-4 lg:grid-cols-3" data-reveal="stagger">
          {rows.map((r) => (
            <li key={r.title} className="s-tile flex flex-col gap-3 p-7 lg:p-8">
              <span className="s-chip flex h-14 w-14 items-center justify-center rounded-[17px] bg-sky text-navy"><Icon name={r.glyph} size={24} /></span>
              <h3 className="pt-2 text-[20px] font-bold">{r.title}</h3>
              <p className="text-[16px] text-ink3">{r.body}</p>
              <a href={`mailto:${r.email}?subject=${encodeURIComponent(r.subject)}`} className="mt-auto self-start rounded-[6px] pt-2 text-[17px] font-bold break-all underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
                {r.email}
              </a>
            </li>
          ))}
        </ul>
        {socials.length > 0 && (
          <div className="flex flex-col gap-4 pt-12">
            <h2 className="text-[20px] font-bold">Follow IntelQA</h2>
            <ul className="flex flex-wrap gap-2">
              {socials.map((s) => (
                <li key={s.name}>
                  <a href={s.href} rel="me noopener" target="_blank" className="inline-flex h-11 items-center rounded-full bg-raised px-5 text-[15px] font-bold hover:bg-raised2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
                    {s.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
    </SiteShell>
  );
}
