// Daily: remove drafts nobody sent, and demo messages and made buttons older than the retention window.
import { CLIP_DAYS_IF_SHARED, type Draft, type Message } from "@/lib/messages";
import { jsonError } from "@/lib/server";
import { shopExpired, type StoredShop } from "@/lib/shops";
import { store } from "@/lib/store";

export async function GET(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return jsonError(401, "Unauthorized");
  const s = store();
  const now = Date.now();
  const gone: string[] = [];
  for (const p of await s.list("drafts/")) {
    const d = await s.getJSON<Draft>(p);
    if (d && now - Date.parse(d.createdAt) > 24 * 3600e3) gone.push(p, d.clipPath);
  }
  for (const p of await s.list("messages/")) {
    const m = await s.getJSON<Message>(p);
    if (m && now - Date.parse(m.createdAt) > CLIP_DAYS_IF_SHARED * 24 * 3600e3) {
      gone.push(p, ...(m.clipPath ? [m.clipPath] : []));
      gone.push(...(await s.list(`inboxes/${m.inboxId}/`)).filter((x) => x.endsWith(`_${m.id}.json`)));
    }
  }
  for (const p of await s.list("shops/")) {
    const made = await s.getJSON<StoredShop>(p);
    if (made && shopExpired(made, now)) gone.push(p);
  }
  await s.remove(gone);
  return Response.json({ removed: gone.length });
}
