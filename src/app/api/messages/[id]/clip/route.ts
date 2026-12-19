// Streams a clip the signer chose to share. Needs the signed link from the shop's email, or the shop's own demo inbox.
import { messagePath, type Message } from "@/lib/messages";
import { jsonError, verifyLink, visitorId } from "@/lib/server";
import { store } from "@/lib/store";

export async function GET(request: Request, ctx: RouteContext<"/api/messages/[id]/clip">) {
  const { id } = await ctx.params;
  const s = store();
  const m = await s.getJSON<Message>(messagePath(id));
  if (!m || !m.clipPath) return jsonError(404, "No video was shared with this message.");
  const inbox = await visitorId(false);
  const allowed = inbox === m.inboxId || verifyLink(id, new URL(request.url).searchParams.get("k"));
  if (!allowed) return jsonError(403, "This video link is not valid.");
  const clip = await s.getBytes(m.clipPath);
  if (!clip) return jsonError(404, "The video has expired or was deleted.");
  return new Response(clip.bytes, { headers: { "Content-Type": clip.contentType, "Cache-Control": "private, no-store" } });
}
