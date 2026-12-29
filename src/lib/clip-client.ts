// Browser side of a clip: name it, upload it, ask for a translation, wait for the English.
import { upload } from "@vercel/blob/client";

export function newDraftId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `drf_${b64}`;
}

const EXT: Record<string, string> = {
  "video/webm": "webm",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/x-m4v": "m4v",
};

export function clipExtension(type: string, name = ""): string | null {
  const base = type.split(";")[0].trim().toLowerCase();
  if (EXT[base]) return EXT[base];
  const fromName = name.toLowerCase().match(/\.(webm|mp4|mov|m4v)$/);
  return fromName ? fromName[1] : null;
}

/** The best recording format this browser supports. Safari records MP4, most others WebM. */
export function recorderMime(): string {
  const options = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return options.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";
}

export async function uploadClip(file: Blob, path: string, useBlob: boolean, contentType: string): Promise<void> {
  if (useBlob) {
    await upload(path, file, { access: "private", handleUploadUrl: "/api/clips", contentType, multipart: file.size > 8_000_000 });
    return;
  }
  const res = await fetch(`/api/clips/local?path=${encodeURIComponent(path)}`, {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: file,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "The upload did not finish.");
}

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? "Something went wrong. Please try again.");
  return body as T;
}

/** Only called after the customer has agreed to Sign-Speak's terms (see Intro in the recorder). */
export async function startTranslation(clipPath: string, shopId: string): Promise<{ draftId: string; seconds: number }> {
  return json(await fetch("/api/drafts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clipPath, shopId, agreed: true }) }));
}

/** Resolves with the English, and whether it is the sample's saved reading instead of a live one. */
export async function waitForEnglish(draftId: string, signal: AbortSignal): Promise<{ text: string; saved: boolean }> {
  const deadline = Date.now() + 3 * 60_000;
  while (Date.now() < deadline) {
    if (signal.aborted) throw new DOMException("Stopped", "AbortError");
    const r = await json<{ status: string; text?: string; saved?: boolean; error?: string }>(await fetch(`/api/drafts/${draftId}`, { signal, cache: "no-store" }));
    if (r.status === "completed") return { text: r.text ?? "", saved: r.saved ?? false };
    if (r.status === "failed") throw new Error(r.error ?? "The translation did not finish. Please record again.");
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  throw new Error("The translation is taking too long. Please record again.");
}

export interface SentMessage {
  id: string;
  deleteToken: string;
  messageUrl: string;
  delivery: string;
}

export async function sendMessage(input: {
  draftId: string;
  english: string;
  shareClip: boolean;
  checked: boolean;
  customerEmail: string | null;
  customerName: string | null;
}): Promise<SentMessage> {
  return json(await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }));
}
