// Server-side wiring: the visitor's private demo inbox, shops, the Sign-Speak client and signed links.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createSignSpeak, type SignSpeak } from "./signspeak";
import { newId, type Message } from "./messages";
import { getShop, KINDS, opensShop, SHOP_ID, type Kind, type StoredShop } from "./shops";
import { SHOP_HINT } from "./signspeak";
import { store } from "./store";

export interface Shop {
  id: string;
  name: string;
  /** Where messages go by email. Empty for the demo shop, whose inbox is on screen. */
  email: string | null;
  tagline: string;
  /** Optional: the shop's own automation (an n8n Webhook node) receives each approved message, signed. */
  webhook: { url: string; secret: string } | null;
  kind: Kind;
  /** Told to Sign-Speak with each clip. */
  hint: string;
  /** Set when someone made this button for their own site. Null for the demo places, where the visitor plays both sides. */
  inboxId: string | null;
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
    kind: "shop",
    hint: SHOP_HINT,
    inboxId: null,
  },
  pharmacy: {
    id: "pharmacy",
    name: "Quillwood Pharmacy",
    email: null,
    tagline: "Prescriptions and advice",
    webhook: null,
    kind: "health",
    hint: KINDS.health.hint,
    inboxId: null,
  },
};

export async function shop(id: string): Promise<Shop | null> {
  if (id === "demo") return { ...SHOPS.demo, webhook: demoWebhook() };
  if (id === "pharmacy") return SHOPS.pharmacy;
  const made = await getShop(store(), id);
  return made && { id: made.id, name: made.name, email: null, tagline: "", webhook: null, kind: made.kind, hint: KINDS[made.kind].hint, inboxId: made.inboxId };
}

const shopCookie = (id: string) => `aia_${id}`;

/** Remember, in this browser only, that the private inbox link was opened. */
export async function rememberShop(id: string, key: string): Promise<void> {
  (await cookies()).set(shopCookie(id), key, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/",
  });
}

/** The made button whose inbox this browser may open, or null. */
export async function openedShop(id: string): Promise<StoredShop | null> {
  if (!SHOP_ID.test(id)) return null;
  const key = (await cookies()).get(shopCookie(id))?.value;
  if (!key) return null;
  const made = await getShop(store(), id);
  return made && opensShop(made, key) ? made : null;
}

/** Whether this browser is the inbox a message was sent to: the visitor's own demo inbox, or a button they made. */
export async function ownsInbox(m: Message): Promise<boolean> {
  if ((await visitorId(false)) === m.inboxId) return true;
  return (await openedShop(m.shopId))?.inboxId === m.inboxId;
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

/** A short signature so a video link works without a login, and only for that message and that video. */
export function signLink(messageId: string, purpose: "clip" | "signed-reply" = "clip"): string {
  return createHmac("sha256", secret()).update(`${purpose}:${messageId}`).digest("base64url").slice(0, 32);
}

export function verifyLink(messageId: string, sig: string | null, purpose: "clip" | "signed-reply" = "clip"): boolean {
  if (!sig) return false;
  const a = Buffer.from(signLink(messageId, purpose));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Where a signed video has got to, in the words the page needs. */
export async function generationStatus(generationId: string): Promise<"working" | "ready" | "failed"> {
  const g = await signspeak().getGeneration(generationId);
  if (g.status === "completed" && g.output) return "ready";
  if (g.status === "failed" || g.status === "canceled") return "failed";
  return "working";
}

/**
 * Streams an avatar video through this app. Sign-Speak's download link is short-lived and served as
 * binary/octet-stream, which iPhones will not play, so the bytes come through here as video/mp4,
 * with the Range requests Safari needs passed along.
 */
export async function streamGeneration(generationId: string, request: Request): Promise<Response> {
  const g = await signspeak().getGeneration(generationId).catch(() => null);
  if (!g?.output) return jsonError(404, "The signed video is not ready.");
  const range = request.headers.get("range");
  const upstream = await fetch(g.output.url, range ? { headers: { Range: range } } : {});
  if (!upstream.ok || !upstream.body) return jsonError(502, "The signed video could not be loaded.");
  const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=300" });
  for (const h of ["content-length", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}

/** Best effort: remove an avatar video from Sign-Speak when the message it belongs to is deleted. */
export async function forgetGeneration(generationId: string): Promise<void> {
  const g = await signspeak().getGeneration(generationId).catch(() => null);
  if (g?.output?.file_id) await signspeak().deleteFile(g.output.file_id).catch(() => {});
}

export function jsonError(status: number, error: string) {
  return Response.json({ error }, { status });
}
