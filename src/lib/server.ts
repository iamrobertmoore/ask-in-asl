// Server-side wiring: the visitor's private demo inbox, shops, the Sign-Speak client and signed links.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createSignSpeak, type SignSpeak } from "./signspeak";
import { newId } from "./messages";

export interface Shop {
  id: string;
  name: string;
  /** Where messages go by email. Empty for the demo shop, whose inbox is on screen. */
  email: string | null;
  tagline: string;
  /** Optional: the shop's own automation (an n8n Webhook node) receives each approved message, signed. */
  webhook: { url: string; secret: string } | null;
}

function demoWebhook(): Shop["webhook"] {
  const url = process.env.DEMO_SHOP_WEBHOOK_URL;
  const secret = process.env.DEMO_SHOP_WEBHOOK_SECRET;
  return url?.startsWith("https://") && secret ? { url, secret } : null;
}

export const SHOPS: Record<string, Shop> = {
  demo: {
    id: "demo",
    name: "Juniper & Thread",
    email: null,
    tagline: "Small-batch knitwear, shipped across the United States",
    webhook: null,
  },
};

export function shop(id: string): Shop | null {
  const s = SHOPS[id];
  if (!s) return null;
  return s.id === "demo" ? { ...s, webhook: demoWebhook() } : s;
}

const VISITOR_COOKIE = "aia_inbox";

/** Each visitor gets their own demo inbox, so judges never see each other's messages. */
export async function visitorId(create = true): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(VISITOR_COOKIE)?.value;
  if (existing && /^inb_[\w-]{16}$/.test(existing)) return existing;
  if (!create) return null;
  const id = newId("inb");
  jar.set(VISITOR_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/" });
  return id;
}

let ss: SignSpeak | null = null;
export function signspeak(): SignSpeak {
  if (!ss) ss = createSignSpeak({ apiKey: process.env.SIGNSPEAK_API_KEY ?? "" });
  return ss;
}

/** The public origin for links in emails: SITE_URL, else the production domain, else the request's own origin. */
export function siteUrl(request?: Request): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return request ? new URL(request.url).origin : "http://localhost:3000";
}

function secret(): string {
  return process.env.LINK_SECRET ?? process.env.SIGNSPEAK_API_KEY ?? "dev-only-secret";
}

/** A short signature so a clip link in the shop's email works without a login, and only for that message. */
export function signLink(messageId: string): string {
  return createHmac("sha256", secret()).update(`clip:${messageId}`).digest("base64url").slice(0, 32);
}

export function verifyLink(messageId: string, sig: string | null): boolean {
  if (!sig) return false;
  const a = Buffer.from(signLink(messageId));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function jsonError(status: number, error: string) {
  return Response.json({ error }, { status });
}
