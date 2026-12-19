// The visitor's own demo inbox, playing the shop.
import { listInbox } from "@/lib/messages";
import { visitorId } from "@/lib/server";
import { store } from "@/lib/store";

export async function GET() {
  const inbox = await visitorId(false);
  if (!inbox) return Response.json({ messages: [] });
  return Response.json({ messages: await listInbox(store(), inbox) });
}
