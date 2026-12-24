// Sends an uploaded clip to Sign-Speak for translation. Returns a draft the signer will review.
import { z } from "zod";
import { reserve, budgetMessage } from "@/lib/budget";
import { CLIP_PATH, draftPath, MAX_CLIP_SECONDS, type Draft } from "@/lib/messages";
import { jsonError, shop, signspeak, visitorId } from "@/lib/server";
import { explain } from "@/lib/signspeak";
import { store } from "@/lib/store";


export const maxDuration = 60;

const Body = z.object({ clipPath: z.string().regex(CLIP_PATH), shopId: z.string() });

export async function POST(request: Request) {
  const inbox = await visitorId();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!inbox || !parsed.success) return jsonError(400, "Something was missing from the request.");
  const { clipPath, shopId } = parsed.data;
  const to = await shop(shopId);
  if (!to) return jsonError(404, "That button was not found. It may have expired.");
  const id = clipPath.slice("clips/".length, clipPath.lastIndexOf("."));
  const s = store();
  if (await s.getJSON(draftPath(id))) return jsonError(409, "This clip was already sent for translation.");

  const clip = await s.getBytes(clipPath);
  if (!clip) return jsonError(404, "The recording did not upload. Please try again.");

  const ss = signspeak();
  try {
    const uploaded = await ss.uploadFile(clip.bytes, clipPath.slice("clips/".length));
    const file = await ss.waitForFile(uploaded.id);
    if (file.status !== "ready") {
      return jsonError(422, file.error?.code === "unsupported_media"
        ? "That video format could not be read. Try recording here instead of uploading."
        : "The video could not be read. Please record it again.");
    }
    const seconds = file.duration_sec ?? MAX_CLIP_SECONDS;
    if (seconds > MAX_CLIP_SECONDS) {
      await ss.deleteFile(file.id).catch(() => {});
      return jsonError(413, "Please keep your question under a minute and a half.");
    }
    const budget = await reserve(s, inbox, seconds);
    if (!budget.ok) {
      await ss.deleteFile(file.id).catch(() => {});
      return jsonError(429, budgetMessage(budget.reason));
    }
    const job = await ss.createTranslation(file.id, { hint: to.hint, idempotencyKey: id, metadata: { app: "ask-in-asl", draft_id: id } });
    const draft: Draft = {
      id, inboxId: inbox, shopId, clipPath, fileId: file.id, translationId: job.id, machineEnglish: null,
      createdAt: new Date().toISOString(),
    };
    await s.putJSON(draftPath(id), draft);
    return Response.json({ draftId: id, seconds });
  } catch (e) {
    return jsonError(502, explain(e));
  }
}
