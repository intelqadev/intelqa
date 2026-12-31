import { env } from "../env";

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

/**
 * Sends one email through Resend. Without RESEND_API_KEY it logs and returns false, so laptops
 * and previews work without mail. Never throws: a failed email shouldn't undo what triggered it.
 */
export async function sendMail(m: { to: string; subject: string; html: string; text: string }) {
  if (!env.RESEND_API_KEY) {
    console.info("[mail] RESEND_API_KEY isn't set, so this email wasn't sent:", m.subject, "to", m.to);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text }),
    });
    if (!res.ok) console.error("[mail]", res.status, (await res.text().catch(() => "")).slice(0, 300));
    return res.ok;
  } catch (e) {
    console.error("[mail]", e instanceof Error ? e.message : e);
    return false;
  }
}

/* ---- one layout for every email we send, in the brand of the landing page ---- */
const FONT = "'Onest',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const NAVY = "#0C1E36";
const MUTED = "#505D6E";

function layout(o: { origin: string; title: string; preheader: string; heading: string; body: string[]; button: { label: string; url: string }; small: string; to: string }) {
  const p = (t: string, last = false) =>
    `<p style="margin:0 0 ${last ? 28 : 14}px;font-family:${FONT};font-size:17px;line-height:1.5;color:${MUTED};">${esc(t)}</p>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(o.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@450;700;750&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#F0F4F7;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F0F4F7;">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F0F4F7;"><tr><td align="center" style="padding:40px 16px 48px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
<tr><td style="padding:0 6px 24px;"><img src="${esc(o.origin)}/email/wordmark.png" width="132" height="30" alt="IntelQA" style="display:block;border:0;width:132px;height:30px;color:${NAVY};font-family:${FONT};font-size:22px;font-weight:750;"></td></tr>
<tr><td style="background:#ffffff;border-radius:32px;padding:40px 32px 32px;">
<div style="width:28px;height:6px;line-height:6px;font-size:0;background:#FF5136;border-radius:3px;margin:0 0 22px;">&nbsp;</div>
<h1 style="margin:0 0 14px;font-family:${FONT};font-size:32px;line-height:1.05;font-weight:750;color:${NAVY};letter-spacing:-0.036em;">${esc(o.heading)}</h1>
${o.body.map((t, i) => p(t, i === o.body.length - 1)).join("\n")}
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:28px;background:${NAVY};"><a href="${esc(o.button.url)}" style="display:inline-block;padding:16px 28px;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:28px;">${esc(o.button.label)}</a></td></tr></table>
<p style="margin:28px 0 0;padding-top:20px;border-top:1px solid #D8DBDF;font-family:${FONT};font-size:14px;line-height:1.55;color:${MUTED};">${esc(o.small)}</p>
</td></tr>
<tr><td style="padding:22px 6px 0;word-break:break-word;font-family:${FONT};font-size:12px;line-height:1.6;color:${MUTED};">This email was sent to ${esc(o.to)} from IntelQA.<br>Past questions, real exam conditions.</td></tr>
</table></td></tr></table></body></html>`;
}

/** The email a new admin gets. `granted` means their account already had the role applied. */
export function adminInviteMail(o: { to: string; inviter: string; role: "content_admin" | "super_admin"; url: string; granted: boolean }) {
  const roleName = o.role === "super_admin" ? "super admin" : "content admin";
  const subject = `${o.inviter} made you an IntelQA ${roleName}`;
  const what =
    o.role === "super_admin"
      ? "You can manage schools, courses, Premium, partners and other admins."
      : "You can upload and review questions for the courses you were given.";
  const how = o.granted
    ? "Sign in with your usual email and password."
    : "Sign in with this email address. We'll send you a code the first time, and you'll set a password after that.";
  const small = "If you weren't expecting this, you can ignore it. Nothing changes until you sign in.";
  const text = `${o.inviter} has made you a ${roleName} on IntelQA. ${what}\n\n${how}\n\n${o.url}\n\n${small}`;
  const html = layout({
    origin: new URL(o.url).origin,
    title: subject,
    preheader: `You're now a ${roleName} on IntelQA.`,
    heading: `You're now an IntelQA ${roleName}`,
    body: [`${o.inviter} has made you a ${roleName}. ${what}`, how],
    button: { label: "Open IntelQA admin", url: o.url },
    small,
    to: o.to,
  });
  return { to: o.to, subject, html, text };
}

const naira = (n: number) => `₦${n.toLocaleString("en-NG")}`;

/**
 * The setup email for a partner: the owner of a new ambassador or centre account (sent when an admin
 * creates it, or makes a fresh link), or a tutor a centre owner invites.
 */
export function partnerInviteMail(o: {
  to: string;
  inviter: string;
  kind: "centre" | "ambassador";
  role: "owner" | "tutor";
  partnerName: string;
  firstName?: string | null;
  commissionNaira?: number;
  url: string;
  days: number;
}) {
  const hi = o.firstName ? `, ${o.firstName}` : "";
  const earn = o.commissionNaira ? ` ${o.kind === "centre" ? "Your centre earns" : "You earn"} ${naira(o.commissionNaira)} each time one of your students pays for Premium, sent straight to your bank account.` : "";
  const copy =
    o.role === "tutor"
      ? {
          subject: `${o.inviter} invited you to ${o.partnerName} on IntelQA`,
          heading: `Join ${o.partnerName} on IntelQA`,
          body: [`${o.inviter} has invited you to help run ${o.partnerName} on IntelQA.`, "Accept the invite to see the students you look after and how they're doing on their past papers."],
          button: "Accept the invite",
        }
      : o.kind === "ambassador"
        ? {
            subject: "Your IntelQA ambassador account is ready",
            heading: `Welcome to IntelQA${hi}`,
            body: [`${o.inviter} has set you up as an IntelQA ambassador.`, `Set up your account to get your own joining link and see the students who sign up through it.${earn}`],
            button: "Set up my account",
          }
        : {
            subject: `Set up ${o.partnerName} on IntelQA`,
            heading: `Set up ${o.partnerName} on IntelQA`,
            body: [
              `${o.inviter} has added ${o.partnerName} to IntelQA.`,
              `Set up your account to get your centre's joining link, add your tutors, and see how your students are doing when they agree to share their scores.${earn}`,
            ],
            button: "Set up my centre",
          };
  const small = `This link works once and runs out in ${o.days} days. Sign in with ${o.to} when you open it. If you weren't expecting this, you can ignore it.`;
  const text = `${copy.body.join(" ")}\n\n${copy.button}: ${o.url}\n\n${small}`;
  const html = layout({
    origin: new URL(o.url).origin,
    title: copy.subject,
    preheader: copy.body[0],
    heading: copy.heading,
    body: copy.body,
    button: { label: copy.button, url: o.url },
    small,
    to: o.to,
  });
  return { to: o.to, subject: copy.subject, html, text };
}
