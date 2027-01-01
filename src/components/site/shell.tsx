import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";
import { Wordmark } from "./brand";
import { CONTACT, LINKS, SOCIALS } from "./content";
import { SiteLoader, loaderStyle } from "./loader";
import { SiteMenu } from "./menu";
import { SiteMotion } from "./motion";
import { SiteNav } from "./nav";
import { Arrow, Wrap } from "./ui";
import "./site.css";

/*
 * The frame of every marketing page: a floating pill header, the footer with its huge wordmark, and the
 * site's motion. Server-rendered; the phone menu and SiteMotion are the only client JavaScript.
 */

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink";

function Header({ current }: { current?: string }) {
  return (
    <header className="s-header">
      <div className="s-pill">
        <a href={LINKS.home} aria-label="IntelQA home" className={`flex-none rounded-lg ${focus}`}>
          <Logo size={26} />
        </a>
        <SiteNav current={current} />
        <div className="flex flex-none items-center gap-1.5">
          <a href={LINKS.signIn} className={`flex h-10 items-center rounded-full px-3 text-[14.5px] font-bold text-ink2 transition-colors duration-300 hover:text-ink ${focus}`}>
            Sign in
          </a>
          <a href={LINKS.start} className={`s-btn hidden h-11 items-center gap-1.5 rounded-full bg-accent pr-4 pl-5 text-[14.5px] font-bold whitespace-nowrap text-on-accent hover:bg-accent-hover sm:inline-flex ${focus}`}>
            Get started <Arrow size={16} />
          </a>
          <span className="lg:hidden">
            <SiteMenu current={current} />
          </span>
        </div>
      </div>
    </header>
  );
}

const FOOT: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Features", href: LINKS.features },
      { label: "How it works", href: LINKS.how },
      { label: "Pricing", href: LINKS.pricing },
      { label: "FAQ", href: LINKS.faq },
      { label: "Start practising", href: LINKS.start },
    ],
  },
  {
    title: "Partners",
    links: [
      { label: "For tutorial centres", href: LINKS.centres },
      { label: "For schools and course reps", href: LINKS.schools },
      { label: "Campus ambassadors", href: `${LINKS.how}#ambassadors` },
      { label: "Book a session", href: LINKS.book },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About us", href: LINKS.about },
      { label: "The team", href: LINKS.team },
      { label: "Contact", href: LINKS.contact },
    ],
  },
  {
    title: "Sign in",
    links: [
      { label: "Sign in", href: LINKS.signIn },
      { label: "For admins", href: LINKS.admin },
    ],
  },
];

function Footer() {
  const socials = SOCIALS.filter((s) => s.href);
  return (
    <footer className="relative mt-10 overflow-hidden border-t border-line">
      <Wrap className="grid gap-12 pt-14 pb-10 lg:grid-cols-[1.2fr_2fr] lg:pt-20">
        <div className="flex flex-col gap-5">
          <p className="max-w-[360px] text-[22px] leading-snug font-bold tracking-[-0.02em] text-ink">
            Past questions, real exam conditions. For university exams, JAMB, ICAN and CIPM.
          </p>
          <a href={`mailto:${CONTACT.hello}`} className={`draw self-start rounded-[6px] text-[17px] font-bold text-ink ${focus}`}>
            {CONTACT.hello}
          </a>
          {socials.length > 0 && (
            <ul className="flex flex-wrap gap-2 pt-1" aria-label="IntelQA on social media">
              {socials.map((s) => (
                <li key={s.name}>
                  <a href={s.href} rel="me noopener" target="_blank" className={`inline-flex h-10 items-center rounded-full bg-raised px-4 text-[14px] font-bold text-ink hover:bg-raised2 ${focus}`}>
                    {s.name}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {FOOT.map((g) => (
            <div key={g.title} className="flex flex-col gap-3">
              <h2 className="text-[14px] font-bold text-ink3">{g.title}</h2>
              <ul className="flex flex-col gap-1.5">
                {g.links.map((l) => (
                  <li key={l.label}>
                    <a href={l.href} className={`draw inline-flex min-h-9 items-center rounded-[6px] py-1 text-[15px] leading-snug text-ink ${focus}`}>
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </Wrap>
      <Wrap className="flex flex-col gap-3 py-6 text-[14px] text-ink3 sm:flex-row sm:items-center sm:justify-between">
        <span>© IntelQA. Made in Nigeria for Nigerian students.</span>
        <span className="flex gap-5">
          <a href={LINKS.privacy} className={`rounded-[6px] hover:text-ink ${focus}`}>Privacy</a>
          <a href={LINKS.terms} className={`rounded-[6px] hover:text-ink ${focus}`}>Terms</a>
          <a href={LINKS.admin} className={`rounded-[6px] hover:text-ink ${focus}`}>For admins</a>
        </span>
      </Wrap>
      <div className="flex justify-center px-2 text-ink" data-reveal="up">
        <Wordmark id="s-foot-clip" className="s-foot-mark translate-y-[12%]" />
      </div>
    </footer>
  );
}

/**
 * Wrap a marketing page. `current` is the page's path ("/", "/about") so its tab is marked.
 * `loader` puts the 4-second opening in front of the page (the home page only).
 */
export function SiteShell({ current, loader, children }: { current?: string; loader?: boolean; children: ReactNode }) {
  return (
    <div className={`site flex min-h-dvh flex-col bg-bg text-ink ${loader ? "site--loader" : ""}`} style={loader ? loaderStyle : undefined}>
      {loader && <SiteLoader />}
      <a href="#main" className="sr-only z-[60] rounded-full bg-accent px-4 py-3 font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <Header current={current} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer />
      <SiteMotion />
    </div>
  );
}
