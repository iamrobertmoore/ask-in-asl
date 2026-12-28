// Email through Resend's HTTP API. With no key configured, nothing is sent and callers fall back to the on-screen inbox.

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string | null;
}

export type MailResult = { sent: true; id: string } | { sent: false; reason: "not-configured" | "failed"; detail?: string };

export function mailConfigured(): boolean {
  return !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
}

export async function sendMail(mail: Mail, f: typeof fetch = fetch): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) return { sent: false, reason: "not-configured" };
  const res = await f("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [mail.to],
      subject: mail.subject,
      text: mail.text,
      ...(mail.html ? { html: mail.html } : {}),
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !body.id) return { sent: false, reason: "failed", detail: body.message ?? res.statusText };
  return { sent: true, id: body.id };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The email the shop receives. Replying to it goes straight to the customer. */
export function shopEmail(o: {
  shopName: string;
  english: string;
  edited: boolean;
  checked: boolean;
  customerName: string | null;
  clipUrl: string | null;
  replyUrl: string;
}): Pick<Mail, "subject" | "text" | "html"> {
  const who = o.customerName ?? "A customer";
  const how = !o.checked
    ? "They signed it in ASL and weren't sure the English translation is right. Before you act on it, reply with what you understood and ask if it's right."
    : o.edited
      ? "They signed it in ASL, checked the English translation and corrected it before sending."
      : "They signed it in ASL and checked the English translation before sending.";
  const clip = o.clipUrl ? `They also shared their video: ${o.clipUrl}` : "They chose to send the text only.";
  const text = `${who} sent ${o.shopName} a question in ASL.\n\n"${o.english}"\n\n${how}\n${clip}\n\nReply to this email to answer them, or use ${o.replyUrl}`;
  const html = `<p>${esc(who)} sent ${esc(o.shopName)} a question in ASL.</p>
<blockquote style="font-size:18px;margin:16px 0;padding:12px 16px;border-left:4px solid #222">${esc(o.english)}</blockquote>
<p>${esc(how)}<br>${o.clipUrl ? `They also shared <a href="${esc(o.clipUrl)}">their video</a>.` : "They chose to send the text only."}</p>
<p>Reply to this email to answer them, or <a href="${esc(o.replyUrl)}">reply here</a>.</p>`;
  return { subject: `A question in ASL from ${who}`, text, html };
}

/** The email the customer receives when the shop replies. */
export function customerEmail(o: { shopName: string; question: string; reply: string; messageUrl: string; signed?: boolean }): Pick<
  Mail,
  "subject" | "text" | "html"
> {
  const link = o.signed ? "Watch the reply in ASL, or delete your message" : "See or delete your message";
  const text = `${o.shopName} replied to your question.\n\nYou asked: "${o.question}"\n\nTheir reply: "${o.reply}"\n\n${link}: ${o.messageUrl}`;
  const html = `<p>${esc(o.shopName)} replied to your question.</p>
<p style="color:#555">You asked: “${esc(o.question)}”</p>
<blockquote style="font-size:18px;margin:16px 0;padding:12px 16px;border-left:4px solid #222">${esc(o.reply)}</blockquote>
<p><a href="${esc(o.messageUrl)}">${link}</a></p>`;
  return { subject: `${o.shopName} replied to your question`, text, html };
}
