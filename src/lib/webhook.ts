// Sends the message to a shop's own automation (an n8n Webhook node, for example).
// The body is signed so the receiver can check it came from Ask in ASL and was not replayed.
import { createHmac } from "node:crypto";
import { wasChecked } from "./checked";
import type { Message } from "./messages";

export const SIGNATURE_HEADER = "X-Ask-In-ASL-Signature";
export const TIMESTAMP_HEADER = "X-Ask-In-ASL-Timestamp";

export interface MessagePayload {
  /** `message.unchecked` when the signer wasn't sure of the English, so an automation can't mistake it for approved. */
  type: "message.approved" | "message.unchecked";
  id: string;
  shop: string;
  created_at: string;
  /** The English the signer sent. Act on it only if `checked` is true; otherwise confirm with the customer first. */
  english: string;
  /** What the machine produced before the signer checked it. */
  machine_english: string;
  edited: boolean;
  checked: boolean;
  customer: { name: string | null; email: string | null };
  clip_url: string | null;
  reply_url: string;
}

export function messagePayload(m: Message, shopName: string, links: { clipUrl: string | null; replyUrl: string }): MessagePayload {
  return {
    type: wasChecked(m) ? "message.approved" : "message.unchecked",
    id: m.id,
    shop: shopName,
    created_at: m.createdAt,
    english: m.english,
    machine_english: m.machineEnglish,
    edited: m.edited,
    checked: wasChecked(m),
    customer: m.customer,
    clip_url: links.clipUrl,
    reply_url: links.replyUrl,
  };
}

/** `sha256=` + hex HMAC of `${timestamp}.${body}`. */
export function sign(secret: string, timestamp: string, body: string): string {
  return `sha256=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
}

export async function deliverWebhook(
  url: string,
  secret: string,
  payload: MessagePayload,
  { fetch: f = fetch, timeoutMs = 5_000, now = () => Date.now() } = {},
): Promise<{ delivered: boolean; status?: number }> {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(now() / 1000));
  try {
    const res = await f(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", [TIMESTAMP_HEADER]: timestamp, [SIGNATURE_HEADER]: sign(secret, timestamp, body) },
      body,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
    return { delivered: res.ok, status: res.status };
  } catch {
    return { delivered: false };
  }
}
