// Polls a draft's translation. When it finishes, the English and its parts are saved and Sign-Speak's copy of the file is deleted.
import { draftPath, type Draft } from "@/lib/messages";
import { jsonError, signspeak, visitorId } from "@/lib/server";
import { explain } from "@/lib/signspeak";
import { store } from "@/lib/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/drafts/[id]">) {
  const { id } = await ctx.params;
  const inbox = await visitorId(false);
  const s = store();
  const draft = await s.getJSON<Draft>(draftPath(id));
  if (!draft || draft.inboxId !== inbox) return jsonError(404, "That recording was not found.");
  if (draft.machineEnglish !== null) return Response.json({ status: "completed", text: draft.machineEnglish, saved: draft.saved ?? false });
  if (!draft.translationId) return jsonError(409, "This recording was not sent for translation.");
  try {
    const job = await signspeak().getTranslation(draft.translationId);
    if (job.status === "completed") {
      draft.machineEnglish = (job.text ?? "").trim();
      draft.segments = (job.segments ?? []).map(({ id, text }) => ({ id, text }));
      await s.putJSON(draftPath(id), draft);
      if (draft.fileId) await signspeak().deleteFile(draft.fileId).catch(() => {});
      return Response.json({ status: "completed", text: draft.machineEnglish });
    }
    if (job.status === "failed" || job.status === "canceled") {
      return Response.json({ status: "failed", error: "The translation did not finish. Please record again." });
    }
    return Response.json({ status: job.status });
  } catch (e) {
    return jsonError(502, explain(e));
  }
}
