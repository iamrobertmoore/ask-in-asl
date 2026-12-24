// Make an Ask in ASL button for any site: returns its id for the page and the key to its private inbox.
import { jsonError, rememberShop, visitorId } from "@/lib/server";
import { createShop, ShopInput } from "@/lib/shops";
import { store } from "@/lib/store";

export async function POST(request: Request) {
  const visitor = await visitorId();
  const parsed = ShopInput.safeParse(await request.json().catch(() => null));
  if (!visitor || !parsed.success) return jsonError(400, parsed.error?.issues[0]?.message ?? "Please check the name.");
  const made = await createShop(store(), visitor, parsed.data);
  if (!made.ok) return jsonError(429, "The demo has made all the buttons it can today. It resets at midnight UTC.");
  await rememberShop(made.shop.id, made.key);
  return Response.json({ id: made.shop.id, name: made.shop.name, key: made.key });
}
