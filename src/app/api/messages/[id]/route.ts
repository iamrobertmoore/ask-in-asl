// The signer's own view of their message, and the delete link.
import { deleteMessage, hashToken, messagePath, toPublic, type Message } from "@/lib/messages";
import { forgetGeneration, jsonError, visitorId } from "@/lib/server";
import { store } from "@/lib/store";

// Readable with the signer's token (from their link) or from the demo inbox that received it.
export async function GET(request: Request, ctx: RouteContext<"/api/messages/[id]">) {
  const { id } = await ctx.params;
  const m = await store().getJSON<Message>(messagePath(id));
  if (!m) return jsonError(404, "This message was deleted or never existed.");
  const token = new URL(request.url).searchParams.get("t") ?? "";
  const owner = (token && hashToken(token) === m.deleteTokenHash) || (await visitorId(false)) === m.inboxId;
  if (!owner) return jsonError(403, "This link is not valid for this message.");
  return Response.json(toPublic(m));
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/messages/[id]">) {
  const { id } = await ctx.params;
  const { token } = (await request.json().catch(() => ({}))) as { token?: string };
  const before = await store().getJSON<Message>(messagePath(id));
  const result = await deleteMessage(store(), id, token ?? "");
  if (result === "forbidden") return jsonError(403, "That delete link is not valid for this message.");
  if (result === "not-found") return jsonError(404, "This message was already deleted.");
  // Sign-Speak's copy of the clip was already deleted when the translation finished. The signed reply goes now.
  const signed = before?.reply?.signed?.generationId;
  if (signed) await forgetGeneration(signed);
  return Response.json({ deleted: true });
}
