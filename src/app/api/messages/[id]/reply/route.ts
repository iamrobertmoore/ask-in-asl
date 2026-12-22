// The shop answers from the demo inbox. The reply is emailed to the customer when email is configured,
// and Sign-Speak's avatar starts signing it so the customer can watch it in ASL.
import { reserveSigning } from "@/lib/budget";
import { customerEmail, sendMail } from "@/lib/mail";
import { addReply, messagePath, ReplyInput, toPublic, type Message } from "@/lib/messages";
import { jsonError, shop, signspeak, siteUrl, visitorId } from "@/lib/server";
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
  // Signing is a bonus: if the allowance is spent or the API is busy, the written reply still goes.
  if ((await reserveSigning(s, existing.inboxId, m.reply!.text)).ok) {
    const job = await signspeak()
      .createGeneration(m.reply!.text, { idempotencyKey: `reply-${id}-${m.reply!.at}`, metadata: { app: "ask-in-asl", message_id: id } })
      .catch(() => null);
    m.reply!.signed = job ? { generationId: job.id } : null;
  }
  const theShop = shop(m.shopId);
  const to = m.customer.email;
  const mail = customerEmail({
    shopName: theShop?.name ?? "The shop",
    question: m.english,
    reply: m.reply!.text,
    messageUrl: `${siteUrl(request)}/m/${m.id}`,
    signed: !!m.reply!.signed,
  });
  const r = to ? await sendMail({ to, ...mail }) : ({ sent: false, reason: "not-configured" } as const);
  m.delivery.toCustomer = r.sent ? "sent" : r.reason === "not-configured" ? "not-configured" : "failed";
  await s.putJSON(messagePath(id), m);
  return Response.json(toPublic(m));
}
