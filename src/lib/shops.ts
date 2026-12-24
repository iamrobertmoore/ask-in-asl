// Buttons people make for their own site: a name, a kind of place, and a private inbox opened with a key.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { hashToken, newId } from "./messages";
import type { Store } from "./store";

export const SHOP_DAYS = 30;
/** Buttons one visitor may make per UTC day, and everyone together. */
export const VISITOR_DAILY_SHOPS = 10;
export const DAILY_SHOPS = 300;

/** What Sign-Speak is told about the clip, so the model expects the right kind of question. */
export const KINDS = {
  shop: { label: "A shop", hint: "A customer's question to a small shop, about an order, delivery, returns, sizes or a product." },
  health: { label: "A clinic or pharmacy", hint: "A patient's question to a clinic or pharmacy, about an appointment, a prescription, a dose or opening hours." },
  housing: { label: "A landlord or housing office", hint: "A tenant's message to a landlord or housing office, about a repair, rent, a lease or access to the building." },
  school: { label: "A school or college", hint: "A message to a school from a parent or student, about a class, an absence, a meeting or a form." },
  other: { label: "Somewhere else", hint: "A question sent to an organisation through its contact page." },
} as const;
export type Kind = keyof typeof KINDS;

export interface StoredShop {
  id: string;
  name: string;
  kind: Kind;
  inboxId: string;
  keyHash: string;
  createdAt: string;
}

export const ShopInput = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Please give it a name.")
    .max(48, "Please keep the name under 48 characters.")
    .refine((n) => !/[<>]|https?:|\p{Cc}/iu.test(n), "Please use a plain name, without links or symbols."),
  kind: z.enum(Object.keys(KINDS) as [Kind, ...Kind[]]),
});
export type ShopInput = z.infer<typeof ShopInput>;

export const SHOP_ID = /^shp_[\w-]{16}$/;
export const shopPath = (id: string) => `shops/${id}.json`;
const countPath = (now: Date) => `budget/shops-${now.toISOString().slice(0, 10)}.json`;

export async function createShop(
  s: Store,
  visitorId: string,
  input: ShopInput,
  now = new Date(),
): Promise<{ ok: true; shop: StoredShop; key: string } | { ok: false }> {
  const path = countPath(now);
  const day = (await s.getJSON<{ total: number; visitors: Record<string, number> }>(path)) ?? { total: 0, visitors: {} };
  if (day.total >= DAILY_SHOPS || (day.visitors[visitorId] ?? 0) >= VISITOR_DAILY_SHOPS) return { ok: false };
  day.total += 1;
  day.visitors[visitorId] = (day.visitors[visitorId] ?? 0) + 1;
  await s.putJSON(path, day);
  const key = randomBytes(24).toString("base64url");
  const shop: StoredShop = {
    id: newId("shp"),
    name: input.name,
    kind: input.kind,
    inboxId: newId("inb"),
    keyHash: hashToken(key),
    createdAt: now.toISOString(),
  };
  await s.putJSON(shopPath(shop.id), shop);
  return { ok: true, shop, key };
}

export async function getShop(s: Store, id: string, now = Date.now()): Promise<StoredShop | null> {
  if (!SHOP_ID.test(id)) return null;
  const shop = await s.getJSON<StoredShop>(shopPath(id));
  return shop && !shopExpired(shop, now) ? shop : null;
}

export const shopExpired = (shop: StoredShop, now = Date.now()) => now - Date.parse(shop.createdAt) > SHOP_DAYS * 24 * 3600e3;

/** Only the key from the private inbox link opens a shop's inbox. */
export function opensShop(shop: StoredShop, key: string | null | undefined): boolean {
  if (!key) return false;
  const a = Buffer.from(hashToken(key));
  const b = Buffer.from(shop.keyHash);
  return a.length === b.length && timingSafeEqual(a, b);
}
