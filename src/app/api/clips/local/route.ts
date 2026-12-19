// Local development only: without a Blob token, clips are kept in memory.
import { store, memoryStore } from "@/lib/store";
import { jsonError, visitorId } from "@/lib/server";
import { CLIP_PATH } from "@/lib/messages";

export async function POST(request: Request) {
  if (process.env.BLOB_READ_WRITE_TOKEN) return jsonError(404, "Not found");
  await visitorId();
  const path = new URL(request.url).searchParams.get("path") ?? "";
  if (!CLIP_PATH.test(path)) return jsonError(400, "Bad clip name");
  const s = store() as ReturnType<typeof memoryStore>;
  const bytes = await request.blob();
  s.files.set(path, { bytes, contentType: request.headers.get("content-type") ?? "video/webm" });
  return Response.json({ pathname: path });
}
