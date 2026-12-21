// The avatar video of the shop's reply. Needs the signed link that the status route hands out.
import { messagePath, type Message } from "@/lib/messages";
import { jsonError, streamGeneration, verifyLink } from "@/lib/server";
import { store } from "@/lib/store";

export async function GET(request: Request, ctx: RouteContext<"/api/messages/[id]/signed-reply/video">) {
  const { id } = await ctx.params;
  if (!verifyLink(id, new URL(request.url).searchParams.get("k"), "signed-reply")) return jsonError(403, "This video link is not valid.");
  const m = await store().getJSON<Message>(messagePath(id));
  const generationId = m?.reply?.signed?.generationId;
  if (!generationId) return jsonError(404, "There is no signed reply for this message.");
  return streamGeneration(generationId, request);
}
