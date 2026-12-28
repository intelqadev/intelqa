/* Shapes of the partner endpoints (see the shared contract, "Partner" and "Scorecard"). */

export type PartnerKind = "centre" | "ambassador";
export type PartnerStatus = "invited" | "setting_up" | "live" | "paused";

export type Invite = {
  kind: PartnerKind;
  partnerName: string;
  code: string;
  commissionNaira: number;
  role: "owner" | "tutor";
  expired: boolean;
  used: boolean;
  email: string;
  /** Ambassadors: the school they represent, e.g. "University of Ilorin". */
  institutionName?: string | null;
  link?: string;
};

export type AcceptResult = { partnerId: string; kind: PartnerKind; role: "owner" | "tutor"; next: "profile" | "bank" | "agreement" | "done" };

export type Overview = {
  partner: {
    id: string;
    kind: PartnerKind;
    name: string;
    code: string;
    link: string;
    logoUrl: string | null;
    initials: string;
    status: PartnerStatus;
    area: string | null;
    commissionNaira: number;
    phone?: string | null;
    stages?: string[];
    pausedReason?: string | null;
    /** "diet", "semester" or "year": what one payment cycle is called. */
    cycleWord?: string;
  };
  me: { role: "owner" | "tutor"; name?: string; stages?: string[] };
  counts: { signedUp: number; paying: number; earnedThisCycle: number; earnedAllTime: number; needAttention: number };
  attention: { id: string; name: string; reason: string }[];
  recent: { id: string; name: string; at: string }[];
  /** "ICAN, May 2027 diet. 19 weeks left." */
  subtitle?: string | null;
  /** The topic most students are weakest on. */
  focus?: { topic: string; stage: string; students: number; average: number; lowest?: boolean } | null;
  weakTopics?: { stage: string; topics: { name: string; pct: number }[] } | null;
  weekly?: { label: string; tests: number }[];
};

export type CentreStudent = {
  id: string;
  name: string;
  stage: string | null;
  papers: number | null;
  tests: number | null;
  average: number | null;
  trend: "up" | "down" | "flat" | "few" | null;
  trendPoints?: number | null;
  weakest: string | null;
  lastActive: string | null;
  premium: boolean;
  sharing: boolean;
};

export type CentreStudents = { stages: { name: string; count: number }[]; students: CentreStudent[] };
export type AmbassadorStudents = { students: { id: string; firstName: string; joinedAt: string; paid: boolean }[] };

export type Scorecard = {
  student: { id: string; name: string; initials: string; path: string | null; stage: string | null; level: number | null; institution: string | null };
  average: number | null;
  tests: number;
  trend: "up" | "down" | "flat" | "few";
  trendPoints: number;
  secondsPerQuestion: number | null;
  last10: { at: string; pct: number }[];
  topics: { name: string; course: string; pct: number; answered: number }[];
  attempts: { id: string; at: string; course: string; mode: string; title: string; score: number; total: number; pct: number; right: number; wrong: number; skipped: number; seconds: number }[];
  lastActive: string | null;
  streak?: number | null;
  /** "ICAN Foundation, May 2027" */
  subtitle?: string | null;
};

export type AttemptDetail = {
  attempt: { id: string; at: string; title: string; score: number; total: number; right: number; wrong: number; skipped: number; seconds: number };
  topics: { name: string; right: number; total: number }[];
  questions: { n: number; prompt: string; picked: string | null; correct: string; right: boolean }[];
};

export type Earnings = {
  cycle: { label: string; totalNaira: number };
  allTimeNaira: number;
  accountLast4: string | null;
  bankName: string | null;
  accountName?: string | null;
  rows: { at: string; firstName: string; paidNaira: number; commissionNaira: number; status: "paid" | "reversed"; paidFor?: string | null }[];
};

export type NoteStatus = "processing" | "in_review" | "live" | "sent_back" | "rejected" | "failed";
export type Note = { id: string; title: string; course: string; status: NoteStatus; cards: number | null; comment: string | null; at: string };
export type Notes = { notes: Note[]; courses?: { id: string; code: string; title: string; stage?: string | null }[] };

export type Staff = {
  members: { id: string; name: string; email: string; role: "owner" | "tutor"; stages: string[]; lastSeen?: string | null }[];
  invites: { id: string; email: string; stages: string[]; expiresAt: string }[];
};

export type Share = { link: string; code: string; message: string; posterUrl: string; stats?: { opened: number; signedUp: number; paid: number } };

export type Bank = { name: string; code: string };
export type BankInfo = { bankName: string | null; last4: string | null; accountName: string | null; pending: { bankName: string; at: string } | null };
