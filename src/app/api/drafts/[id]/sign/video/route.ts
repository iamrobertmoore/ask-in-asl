// The avatar video of the signer's English, for their own review screen only.
import { draftPath, type Draft } from "@/lib/messages";
import { jsonError, streamGeneration, visitorId } from "@/lib/server";
import { store } from "@/lib/store";

export async function GET(request: Request, ctx: RouteContext<"/api/drafts/[id]/sign/video">) {
  const { id } = await ctx.params;
  const inbox = await visitorId(false);
  const draft = await store().getJSON<Draft>(draftPath(id));
  if (!draft || draft.inboxId !== inbox || !draft.signedDraft) return jsonError(404, "That video was not found.");
  return streamGeneration(draft.signedDraft.generationId, request);
}
