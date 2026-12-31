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

/** The email a new admin gets. `granted` means their account already had the role applied. */
export function adminInviteMail(o: { to: string; inviter: string; role: "content_admin" | "super_admin"; url: string; granted: boolean }) {
  const role = o.role === "super_admin" ? "a super admin" : "a content admin";
  const subject = `${o.inviter} added you to IntelQA admin`;
  const how = o.granted
    ? "Sign in with your usual email and password."
    : "Sign in with this email address. We'll send you a code the first time, and you'll set a password after that.";
  const text = `${o.inviter} has made you ${role} on IntelQA.\n\n${how}\n\n${o.url}\n\nIf you weren't expecting this, you can ignore it.`;
  const origin = new URL(o.url).origin;
  const font = "'Onest',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f2f5f8;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f5f8;"><tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
<tr><td style="padding:0 4px 20px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle;"><img src="${esc(origin)}/icons/icon-192.png" width="36" height="36" alt="" style="display:block;border:0;border-radius:10px;"></td>
<td style="vertical-align:middle;padding-left:10px;font-family:${font};font-size:20px;font-weight:800;color:#0c2947;">IntelQA</td></tr></table></td></tr>
<tr><td style="background:#ffffff;border:1px solid #dde3ea;border-radius:20px;padding:36px 32px 32px;">
<h1 style="margin:0 0 12px;font-family:${font};font-size:26px;line-height:1.2;font-weight:800;color:#0c2947;">You've been added to IntelQA admin</h1>
<p style="margin:0 0 12px;font-family:${font};font-size:16px;line-height:1.6;color:#3d5066;">${esc(o.inviter)} has made you ${role}.</p>
<p style="margin:0 0 24px;font-family:${font};font-size:16px;line-height:1.6;color:#3d5066;">${esc(how)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:12px;background:#0c2947;"><a href="${esc(o.url)}" style="display:inline-block;padding:14px 26px;font-family:${font};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:12px;">Open IntelQA admin</a></td></tr></table>
<p style="margin:28px 0 0;padding-top:20px;border-top:1px solid #dde3ea;font-family:${font};font-size:14px;line-height:1.6;color:#627181;">If you weren't expecting this, you can ignore it. Nothing changes until you sign in.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { to: o.to, subject, html, text };
}
