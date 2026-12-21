// Where the avatar video of the shop's reply has got to. For the signer (token) or the inbox that replied.
import { hashToken, messagePath, type Message } from "@/lib/messages";
import { generationStatus, jsonError, signLink, visitorId } from "@/lib/server";
import { store } from "@/lib/store";

export async function GET(request: Request, ctx: RouteContext<"/api/messages/[id]/signed-reply">) {
  const { id } = await ctx.params;
  const m = await store().getJSON<Message>(messagePath(id));
  if (!m) return jsonError(404, "This message was deleted or never existed.");
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const owner = (token && hashToken(token) === m.deleteTokenHash) || (await visitorId(false)) === m.inboxId;
  if (!owner) return jsonError(403, "This link is not valid for this message.");
  const generationId = m.reply?.signed?.generationId;
  if (!generationId) return Response.json({ status: "none" });
  const status = await generationStatus(generationId).catch(() => "working" as const);
  return Response.json({
    status,
    ...(status === "ready" ? { videoUrl: `/api/messages/${id}/signed-reply/video?k=${signLink(id, "signed-reply")}` } : {}),
  });
}
