// The private inbox link carries the key after the #, so it never reaches a server log. This checks it once and remembers it.
import { z } from "zod";
import { jsonError, rememberShop } from "@/lib/server";
import { getShop, opensShop } from "@/lib/shops";
import { store } from "@/lib/store";

const Body = z.object({ id: z.string().max(64), key: z.string().min(16).max(64) });

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  const made = parsed.success ? await getShop(store(), parsed.data.id) : null;
  if (!parsed.success || !made || !opensShop(made, parsed.data.key)) return jsonError(403, "That inbox link is not valid, or the button has expired.");
  await rememberShop(made.id, parsed.data.key);
  return Response.json({ name: made.name });
}
