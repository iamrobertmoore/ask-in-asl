// The signer sent it, having checked the English or said they weren't sure: create the message and deliver it to the shop.
import { setTtl } from "@vercel/blob";
import { wasChecked } from "@/lib/checked";
import { mailConfigured, shopEmail, sendMail } from "@/lib/mail";
import { CLIP_DAYS_IF_SHARED, createMessage, draftPath, messagePath, SendInput, type Draft } from "@/lib/messages";
import { feedbackFor } from "@/lib/feedback";
import { forgetGeneration, jsonError, shop, signLink, signspeak, siteUrl, visitorId } from "@/lib/server";
import { store } from "@/lib/store";
import { messagePayload, deliverWebhook } from "@/lib/webhook";

export async function POST(request: Request) {
  const inbox = await visitorId(false);
  const parsed = SendInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Please check the form.");
  const s = store();
  const draft = await s.getJSON<Draft>(draftPath(parsed.data.draftId));
  if (!draft || draft.inboxId !== inbox) return jsonError(404, "That recording was not found. It may have expired.");
  if (!draft.machineEnglish) return jsonError(409, "The translation is not finished yet.");
  const theShop = await shop(draft.shopId);
  if (!theShop) return jsonError(404, "That button was not found. It may have expired.");

  // Where email works, the reply needs an address. Where it does not, no address is kept.
  const emailOn = mailConfigured();
  if (emailOn && !parsed.data.customerEmail) return jsonError(400, "Please add your email, so the shop can reply.");
  const { message, deleteToken } = await createMessage(s, draft, { ...parsed.data, customerEmail: emailOn ? parsed.data.customerEmail : null }, new Date(), {
    inboxId: theShop.inboxId ?? undefined,
    shopName: theShop.name,
  });
  // The signer vouched for the English, so Sign-Speak hears how its reading did. A failure never holds up the message.
  const ratings = feedbackFor(draft.segments, message.english, wasChecked(message));
  if (ratings.length) {
    const told = await Promise.allSettled(ratings.map(async (r) => signspeak().sendFeedback(r)));
    message.delivery.toSignSpeak = told.every((t) => t.status === "fulfilled") ? "sent" : "failed";
    await s.putJSON(messagePath(message.id), message);
  }
  // The signed-back check was only for the signer's review.
  if (draft.signedDraft) await forgetGeneration(draft.signedDraft.generationId);
  if (message.clipPath && process.env.BLOB_READ_WRITE_TOKEN) {
    await setTtl(message.clipPath, { ttlDays: CLIP_DAYS_IF_SHARED }).catch(() => {});
  }

  const base = siteUrl(request);
  const clipUrl = message.clipPath ? `${base}/api/messages/${message.id}/clip?k=${signLink(message.id)}` : null;
  const replyUrl = `${base}/inbox${theShop.inboxId ? `/${theShop.id}` : ""}#${message.id}`;
  if (theShop.webhook) {
    const r = await deliverWebhook(theShop.webhook.url, theShop.webhook.secret, messagePayload(message, theShop.name, { clipUrl, replyUrl }));
    message.delivery.toAutomation = r.delivered ? "sent" : "failed";
    await s.putJSON(messagePath(message.id), message);
  }
  if (theShop.email) {
    const mail = shopEmail({
      shopName: theShop.name,
      english: message.english,
      edited: message.edited,
      checked: wasChecked(message),
      customerName: message.customer.name,
      clipUrl,
      replyUrl,
    });
    const r = await sendMail({ to: theShop.email, replyTo: message.customer.email, ...mail });
    message.delivery.toShop = r.sent ? "sent" : "failed";
    await s.putJSON(messagePath(message.id), message);
  }

  return Response.json({
    id: message.id,
    deleteToken,
    messageUrl: `${base}/m/${message.id}#${deleteToken}`,
    delivery: message.delivery.toShop,
  });
}
