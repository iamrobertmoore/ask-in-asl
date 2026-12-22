// Sends the approved message to a shop's own automation (an n8n Webhook node, for example).
// The body is signed so the receiver can check it came from Ask in ASL and was not replayed.
import { createHmac } from "node:crypto";
import type { Message } from "./messages";

export const SIGNATURE_HEADER = "X-Ask-In-ASL-Signature";
export const TIMESTAMP_HEADER = "X-Ask-In-ASL-Timestamp";

export interface ApprovedPayload {
  type: "message.approved";
  id: string;
  shop: string;
  created_at: string;
  /** The English the signer approved. This is what the shop should act on. */
  english: string;
  /** What the machine produced before the signer checked it. */
  machine_english: string;
  edited: boolean;
  customer: { name: string | null; email: string | null };
  clip_url: string | null;
  reply_url: string;
}

export function approvedPayload(m: Message, shopName: string, links: { clipUrl: string | null; replyUrl: string }): ApprovedPayload {
  return {
    type: "message.approved",
    id: m.id,
    shop: shopName,
    created_at: m.createdAt,
    english: m.english,
    machine_english: m.machineEnglish,
    edited: m.edited,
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
  payload: ApprovedPayload,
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
