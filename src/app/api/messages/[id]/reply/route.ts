// The shop answers from the demo inbox. The reply is emailed to the customer when email is configured.
import { customerEmail, sendMail } from "@/lib/mail";
import { addReply, messagePath, ReplyInput, toPublic, type Message } from "@/lib/messages";
import { jsonError, shop, siteUrl, visitorId } from "@/lib/server";
import { store } from "@/lib/store";

export async function POST(request: Request, ctx: RouteContext<"/api/messages/[id]/reply">) {
  const { id } = await ctx.params;
  const inbox = await visitorId(false);
  const parsed = ReplyInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Please check the reply.");
  const s = store();
  const existing = await s.getJSON<Message>(messagePath(id));
  if (!existing || existing.inboxId !== inbox) return jsonError(404, "That message is not in your inbox.");
  const m = (await addReply(s, id, parsed.data.text))!;
  const theShop = shop(m.shopId);
  const mail = customerEmail({
    shopName: theShop?.name ?? "The shop",
    question: m.english,
    reply: m.reply!.text,
    messageUrl: `${siteUrl(request)}/m/${m.id}`,
  });
  const r = await sendMail({ to: m.customer.email, ...mail });
  m.delivery.toCustomer = r.sent ? "sent" : r.reason === "not-configured" ? "not-configured" : "failed";
  await s.putJSON(messagePath(id), m);
  return Response.json(toPublic(m));
}
