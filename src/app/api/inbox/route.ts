// The visitor's own demo inbox, playing the shop.
import { listInbox } from "@/lib/messages";
import { jsonError, openedShop, visitorId } from "@/lib/server";
import { store } from "@/lib/store";

export async function GET(request: Request) {
  // A button someone made has its own inbox, opened by the key in its private link.
  const made = new URL(request.url).searchParams.get("shop");
  if (made) {
    const theirs = await openedShop(made);
    if (!theirs) return jsonError(403, "Open this inbox from the private link you were given.");
    return Response.json({ shopName: theirs.name, messages: await listInbox(store(), theirs.inboxId) });
  }
  const inbox = await visitorId(false);
  if (!inbox) return Response.json({ messages: [] });
  return Response.json({ messages: await listInbox(store(), inbox) });
}
