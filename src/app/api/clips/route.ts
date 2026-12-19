// Issues one-time tokens so the browser uploads a clip straight to private storage (phone videos are too big for a function body).
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { CLIP_DAYS_IF_UNSENT, CLIP_PATH } from "@/lib/messages";
import { jsonError, visitorId } from "@/lib/server";


export async function POST(request: Request) {
  const inbox = await visitorId();
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!inbox) throw new Error("No visitor");
        if (!CLIP_PATH.test(pathname)) throw new Error("Bad clip name");
        return {
          allowedContentTypes: ["video/webm", "video/mp4", "video/quicktime", "video/x-m4v"],
          maximumSizeInBytes: 200 * 1024 * 1024,
          addRandomSuffix: false,
          allowOverwrite: false,
          ttlDays: CLIP_DAYS_IF_UNSENT,
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    return jsonError(400, (e as Error).message);
  }
}
