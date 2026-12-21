// Signs the English back with Sign-Speak's avatar, so the signer can check the meaning in ASL before sending.
import { createHash } from "node:crypto";
import { z } from "zod";
import { budgetMessage, reserveSigning } from "@/lib/budget";
import { draftPath, type Draft } from "@/lib/messages";
import { generationStatus, jsonError, signspeak, visitorId } from "@/lib/server";
import { explain } from "@/lib/signspeak";
import { store } from "@/lib/store";

const Body = z.object({ text: z.string().trim().min(1).max(2000) });

async function ownDraft(id: string) {
  const inbox = await visitorId(false);
  const draft = await store().getJSON<Draft>(draftPath(id));
  return draft && draft.inboxId === inbox ? draft : null;
}

export async function POST(request: Request, ctx: RouteContext<"/api/drafts/[id]/sign">) {
  const { id } = await ctx.params;
  const draft = await ownDraft(id);
  if (!draft) return jsonError(404, "That recording was not found. It may have expired.");
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "There is no English to sign.");
  const { text } = parsed.data;
  if (draft.signedDraft?.text === text) return Response.json({ status: "working" });
  const s = store();
  const budget = await reserveSigning(s, draft.inboxId, text);
  if (!budget.ok) return jsonError(429, budgetMessage(budget.reason));
  try {
    const key = createHash("sha256").update(`${id}:${text}`).digest("base64url").slice(0, 40);
    const job = await signspeak().createGeneration(text, { idempotencyKey: key, metadata: { app: "ask-in-asl", draft_id: id } });
    draft.signedDraft = { generationId: job.id, text };
    await s.putJSON(draftPath(id), draft);
    return Response.json({ status: "working" });
  } catch (e) {
    return jsonError(502, explain(e));
  }
}

export async function GET(_req: Request, ctx: RouteContext<"/api/drafts/[id]/sign">) {
  const { id } = await ctx.params;
  const draft = await ownDraft(id);
  if (!draft) return jsonError(404, "That recording was not found. It may have expired.");
  if (!draft.signedDraft) return Response.json({ status: "none" });
  const status = await generationStatus(draft.signedDraft.generationId).catch(() => "working" as const);
  return Response.json({
    status,
    text: draft.signedDraft.text,
    ...(status === "ready" ? { videoUrl: `/api/drafts/${id}/sign/video?g=${encodeURIComponent(draft.signedDraft.generationId)}` } : {}),
  });
}
