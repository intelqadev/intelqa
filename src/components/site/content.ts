/**
 * Words and settings for the IntelQA marketing site that the owner is expected to change.
 * Edit this file to update the team, contact emails and social links; the pages read from here.
 */
import { appUrl, siteUrl } from "@/lib/hosts";

/* ───────────────────────── Contact ───────────────────────── */

/** Where people write to. Change these to the real inboxes before launch. */
export const CONTACT = {
  /** General questions, shown on Contact and in the footer. */
  hello: "hello@intelqa.com",
  /** Students and parents with a problem in the app. */
  support: "support@intelqa.app",
  /** Tutorial centres, schools and ambassadors. */
  partners: "hello@intelqa.com",
  /** Jobs and volunteering ("Work with us" on The team). */
  jobs: "hello@intelqa.com",
  /** Shown under the emails. Keep it to something the team can actually keep. */
  responseTime: "A person replies within one working day, Monday to Friday.",
} as const;

/**
 * Social accounts. Leave `href` empty ("") until the account exists: empty ones are hidden.
 * Example: { name: "Instagram", href: "https://instagram.com/intelqa" }
 */
export const SOCIALS: { name: "Instagram" | "X" | "TikTok" | "WhatsApp" | "LinkedIn" | "YouTube"; href: string }[] = [
  { name: "Instagram", href: "" },
  { name: "X", href: "" },
  { name: "TikTok", href: "" },
  { name: "WhatsApp", href: "" },
  { name: "LinkedIn", href: "" },
  { name: "YouTube", href: "" },
];

/* ───────────────────────── The team ───────────────────────── */

export type TeamMember = {
  name: string;
  role: string;
  bio: string;
  /** Two letters shown on the tile when there is no photo. */
  initials: string;
  /** A square photo in /public, e.g. "/team/ada.jpg". Leave null to show the initials tile. */
  photo: string | null;
  /** Optional public link (LinkedIn, X). Leave empty to hide it. */
  link?: string;
};

/**
 * THE TEAM: edit this list. One entry per person, in the order they should appear.
 * These are placeholders: replace each name, bio and initials, or remove the entry.
 * Add a photo by putting a square image in /public/team and setting `photo: "/team/name.jpg"`.
 */
export const TEAM: TeamMember[] = [
  { name: "Founder name", role: "Founder", bio: "Add a short bio.", initials: "IQ", photo: null },
  { name: "Team member name", role: "Product and design", bio: "Add a short bio.", initials: "PD", photo: null },
  { name: "Team member name", role: "Engineering", bio: "Add a short bio.", initials: "EN", photo: null },
  { name: "Team member name", role: "Content and quality", bio: "Add a short bio. This is the course reps and tutors who check every question.", initials: "CQ", photo: null },
  { name: "Team member name", role: "Partnerships", bio: "Add a short bio.", initials: "PA", photo: null },
];

/* ───────────────────────── Links ───────────────────────── */

export const LINKS = {
  home: siteUrl("/"),
  features: siteUrl("/features"),
  how: siteUrl("/how-it-works"),
  resources: siteUrl("/resources"),
  pricing: siteUrl("/pricing"),
  centres: siteUrl("/centres"),
  schools: siteUrl("/schools"),
  about: siteUrl("/about"),
  team: siteUrl("/team"),
  faq: siteUrl("/faq"),
  book: siteUrl("/book"),
  contact: siteUrl("/contact"),
  privacy: siteUrl("/privacy"),
  terms: siteUrl("/terms"),
  start: appUrl("/register"),
  signIn: appUrl("/login"),
  admin: appUrl("/admin/sign-in"),
} as const;

/** One link in the header. `path` is what each page passes as `current` to SiteShell. */
export type NavItem = { path: string; label: string; href: string; desc: string; glyph: string };
/** A top-level header entry: a direct link, or a small menu of related pages. */
export type NavEntry = { label: string; path?: string; href?: string; items?: NavItem[] };

/**
 * The header has direct links and grouped menus. Active pages highlight their parent.
 */
export const NAV: NavEntry[] = [
  { label: "Product", path: "/", href: LINKS.home },
  { label: "Features", path: "/features", href: LINKS.features },
  {
    label: "Solutions",
    items: [
      { path: "/sign-in", label: "For students", href: LINKS.start, desc: "Practise real past questions on a CBT clock", glyph: "profile" },
      { path: "/centres", label: "For tutorial centres", href: LINKS.centres, desc: "See where your students need more practice", glyph: "building" },
      { path: "/schools", label: "For schools", href: LINKS.schools, desc: "Turn past papers into checked practice", glyph: "file" },
      { path: "/how-it-works#ambassadors", label: "Campus ambassadors", href: `${LINKS.how}#ambassadors`, desc: "Bring your coursemates and support IntelQA on campus", glyph: "users" },
    ],
  },
  {
    label: "Resources",
    items: [
      { path: "/resources", label: "Resource hub", href: LINKS.resources, desc: "Guides, features and answers to common questions", glyph: "book" },
      { path: "/how-it-works", label: "How it works", href: LINKS.how, desc: "From sign-up to exam-ready, step by step", glyph: "list" },
      { path: "/pricing", label: "Pricing", href: LINKS.pricing, desc: "Compare free practice and Premium", glyph: "gem" },
      { path: "/faq", label: "Frequently asked questions", href: LINKS.faq, desc: "Answers about practice, payment and privacy", glyph: "info" },
      { path: "/book", label: "Book a session", href: LINKS.book, desc: "Talk to a person at IntelQA", glyph: "calendar" },
    ],
  },
  { label: "About", path: "/about", href: LINKS.about },
];

/** True when `current` is this entry's page or one of its menu's pages. */
export const navActive = (e: NavEntry, current?: string) => !!current && (e.path === current || !!e.items?.some((i) => i.path === current));

/* ───────────────────────── Product facts ───────────────────────── */

/** Premium price shown across the site. The real price per plan is set in Admin › Premium. */
export const PREMIUM_NAIRA = 5000;
/** What a partner earns per Premium payment from a student they brought. */
export const PARTNER_NAIRA = 500;

export const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

/* ───────────────────────── FAQ ───────────────────────── */

export type Faq = { q: string; a: string };

export const FAQ: { group: string; id: string; items: Faq[] }[] = [
  {
    group: "Students",
    id: "students",
    items: [
      {
        q: "Which exams can I practise for?",
        a: "University exams (we are live for University of Ilorin 100-level courses), JAMB (UTME), and the ICAN and CIPM professional exams. More schools and exam bodies are on the way. If yours isn't open yet, you can join the waitlist in the app.",
      },
      {
        q: "Are these real past questions?",
        a: "Yes. Course reps and tutors send us past papers, we turn them into questions, and a person checks every question and answer before any student sees it. If something still looks wrong, report it from the question and we fix it.",
      },
      {
        q: "Is it like the real CBT?",
        a: "Exam simulation gives you the same number of questions, the same time and the same marking as the real paper, on a clock that keeps running. You can flag questions and jump around with the question grid, just like the centre.",
      },
      {
        q: "How do leaderboards stay fair?",
        a: "You join a course board after three ranked tests, and your place comes from your best recent scores, not one lucky go. Answers that come in too fast to be real are held for a person to check before they count.",
      },
      {
        q: "What happens if I miss a day?",
        a: "You earn a streak freeze for every seven days in a row, and you can hold two. A freeze covers a missed day so your streak lives on.",
      },
    ],
  },
  {
    group: "Paying",
    id: "paying",
    items: [
      {
        q: "How much is Premium?",
        a: `${naira(PREMIUM_NAIRA)} for one cycle: a semester at university, your UTME year for JAMB, or one exam diet for ICAN and CIPM. You pay once. It doesn't renew by itself.`,
      },
      {
        q: "How can I pay?",
        a: "With a card, a bank transfer or USSD, through Paystack. Your card details go to Paystack and never reach us.",
      },
      {
        q: "What stays free?",
        a: "The daily challenge, three quick drills a day, the first quiz in each of your courses (with explanations), leaderboards, streaks and badges. You can use IntelQA for free for as long as you like.",
      },
      {
        q: "I paid but Premium didn't switch on.",
        a: `Close and open the app once. If it still says free, email ${CONTACT.support} with your Paystack reference and we will sort it out.`,
      },
    ],
  },
  {
    group: "Offline",
    id: "offline",
    items: [
      {
        q: "Does it work without data?",
        a: "Yes. Download a course while you have a connection (about 200 KB a paper) and you can sit its papers with no network at all. Your results wait on your phone and sync when you are back online.",
      },
      {
        q: "Will it run on my phone?",
        a: "IntelQA runs in the browser and can be added to your home screen like an app. It is built for cheap Android phones and slow networks. Opera Mini's data-saver mode can't run it, so use Chrome or the phone's own browser.",
      },
      {
        q: "Do offline tests count on the leaderboard?",
        a: "They earn XP and keep your streak, but they don't move course boards. Boards only count tests sat online, so everyone is timed the same way.",
      },
    ],
  },
  {
    group: "Centres",
    id: "centres",
    items: [
      {
        q: "How does a tutorial centre join?",
        a: "Book a session with us. We set up your centre, give you a link and a short code like FINEPOINT, and your students join through it.",
      },
      {
        q: `How does the ${naira(PARTNER_NAIRA)} work?`,
        a: `Each time a student you brought pays for Premium, ${naira(PARTNER_NAIRA)} goes to your bank account, on every renewal. Paystack splits the payment automatically, so there is nothing to claim. The student pays the same price either way.`,
      },
      {
        q: "What can a centre see?",
        a: "For students who agree to share: scores, weak topics and when they last practised. Students can switch sharing off at any time. Centres never see email addresses, phone numbers, passwords or payments.",
      },
    ],
  },
  {
    group: "Privacy",
    id: "privacy",
    items: [
      {
        q: "Who can see my scores?",
        a: "Other students see your name, rank and course score on boards, and you can hide yourself from boards in Settings. A centre sees your scores only if you said yes to sharing.",
      },
      {
        q: "Do you sell my data or show ads?",
        a: "No. We don't sell data and there are no ads.",
      },
      {
        q: "How do I delete my account?",
        a: `Email ${CONTACT.support} from your account email and we will delete your account and results within 30 days.`,
      },
    ],
  },
];
