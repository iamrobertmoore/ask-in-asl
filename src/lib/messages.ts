// The product's records: a draft (a clip and its translation) and a message (what the signer sent).
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { Store } from "./store";

export const CLIP_DAYS_IF_UNSENT = 1;
export const CLIP_DAYS_IF_SHARED = 30;
export const MAX_CLIP_SECONDS = 90;

export interface Draft {
  id: string;
  inboxId: string;
  shopId: string;
  clipPath: string;
  fileId: string | null;
  translationId: string | null;
  machineEnglish: string | null;
  /** The parts Sign-Speak read it in, kept so the signer's corrections can be sent back as feedback. */
  segments?: { id: string; text: string }[];
  createdAt: string;
  /** True when this is the sample clip with its saved reading, because a live one couldn't be had. */
  saved?: boolean;
  /** The English signed back by the avatar, if the signer asked to see it. */
  signedDraft?: { generationId: string; text: string } | null;
}

export interface Message {
  id: string;
  shopId: string;
  /** Kept with the message, so it still reads right if the button is later removed. */
  shopName?: string;
  inboxId: string;
  createdAt: string;
  machineEnglish: string;
  english: string;
  edited: boolean;
  /** False when the signer said they weren't sure the English is right. Missing on messages from before that choice. */
  checked?: boolean;
  clipPath: string | null;
  /** No email is asked for or kept when this deployment cannot send any. */
  customer: { name: string | null; email: string | null };
  deleteTokenHash: string;
  /** `signed` is the avatar video of the reply, made when the shop replies. */
  reply: { text: string; at: string; signed?: { generationId: string } | null } | null;
  delivery: { toShop: "sent" | "demo-inbox" | "failed"; toCustomer: "sent" | "not-yet" | "failed" | "not-configured";
    /** Set only when the shop has its own automation connected. */
    toAutomation?: "sent" | "failed";
    /** Set when the signer vouched for the English and Sign-Speak was told how its reading did. */
    toSignSpeak?: "sent" | "failed";
  };
}

/** What the signer's link or the receiving inbox may see. Never the token hash or the inbox cookie. */
export type PublicMessage = Omit<Message, "deleteTokenHash" | "inboxId"> & { shopName: string };

export const newId = (prefix: string) => `${prefix}_${randomBytes(12).toString("base64url")}`;
export const hashToken = (t: string) => createHash("sha256").update(t).digest("base64url");

export const draftPath = (id: string) => `drafts/${id}.json`;
export const messagePath = (id: string) => `messages/${id}.json`;
export const inboxIndexPrefix = (inboxId: string) => `inboxes/${inboxId}/`;

export const SendInput = z.object({
  draftId: z.string().min(4).max(64),
  english: z.string().trim().min(1, "The message is empty.").max(2000, "Please keep the message under 2,000 characters."),
  shareClip: z.boolean(),
  /** False sends the English without the signer vouching for it. The shop is told. */
  checked: z.boolean().optional(),
  customerEmail: z.string().trim().email("Please check the email address.").optional().nullable(),
  customerName: z.string().trim().max(80).optional().nullable(),
});
export type SendInput = z.infer<typeof SendInput>;

export const ReplyInput = z.object({
  text: z.string().trim().min(1, "The reply is empty.").max(4000),
});

/** Same words, ignoring spacing and case: the signer approved the machine's English unchanged. */
export function sameEnglish(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  return norm(a) === norm(b);
}

export function toPublic(m: Message): PublicMessage {
  const { deleteTokenHash: _hash, inboxId: _inbox, ...rest } = m;
  void _hash;
  void _inbox;
  return { ...rest, shopName: m.shopName ?? "Juniper & Thread" };
}

export async function createMessage(
  s: Store,
  draft: Draft,
  input: SendInput,
  now = new Date(),
  /** Where it goes: the visitor's own demo inbox, unless the button belongs to someone. */
  to: { inboxId?: string; shopName?: string } = {},
): Promise<{ message: Message; deleteToken: string }> {
  if (!draft.machineEnglish) throw new Error("The translation is not finished yet.");
  const deleteToken = randomBytes(24).toString("base64url");
  const message: Message = {
    id: newId("msg"),
    shopId: draft.shopId,
    ...(to.shopName ? { shopName: to.shopName } : {}),
    inboxId: to.inboxId ?? draft.inboxId,
    createdAt: now.toISOString(),
    machineEnglish: draft.machineEnglish,
    english: input.english,
    edited: !sameEnglish(draft.machineEnglish, input.english),
    checked: input.checked !== false,
    clipPath: input.shareClip ? draft.clipPath : null,
    customer: { name: input.customerName || null, email: input.customerEmail || null },
    deleteTokenHash: hashToken(deleteToken),
    reply: null,
    delivery: { toShop: "demo-inbox", toCustomer: "not-yet" },
  };
  await s.putJSON(messagePath(message.id), message);
  await s.putJSON(`${inboxIndexPrefix(message.inboxId)}${message.createdAt}_${message.id}.json`, { id: message.id });
  // The clip leaves with the message only if the signer chose that. Otherwise it goes now.
  const remove = [draftPath(draft.id)];
  if (!input.shareClip) remove.push(draft.clipPath);
  await s.remove(remove);
  return { message, deleteToken };
}

export async function listInbox(s: Store, inboxId: string): Promise<PublicMessage[]> {
  const index = await s.list(inboxIndexPrefix(inboxId));
  const ids = index.map((p) => p.slice(p.lastIndexOf("_msg_") + 1).replace(/\.json$/, ""));
  const msgs = await Promise.all(ids.map((id) => s.getJSON<Message>(messagePath(id))));
  return msgs
    .filter((m): m is Message => !!m)
    .map(toPublic)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Delete a message and its clip. Needs the token from the signer's own link. */
export async function deleteMessage(s: Store, id: string, token: string): Promise<"deleted" | "not-found" | "forbidden"> {
  const m = await s.getJSON<Message>(messagePath(id));
  if (!m) return "not-found";
  if (hashToken(token) !== m.deleteTokenHash) return "forbidden";
  const index = await s.list(inboxIndexPrefix(m.inboxId));
  await s.remove([messagePath(id), ...index.filter((p) => p.endsWith(`_${id}.json`)), ...(m.clipPath ? [m.clipPath] : [])]);
  return "deleted";
}

export async function addReply(s: Store, id: string, text: string, now = new Date()): Promise<Message | null> {
  const m = await s.getJSON<Message>(messagePath(id));
  if (!m) return null;
  m.reply = { text, at: now.toISOString() };
  await s.putJSON(messagePath(id), m);
  return m;
}

/** Clip names the browser may upload: clips/<draft id>.<video extension>. */
export const CLIP_PATH = /^clips\/drf_[\w-]{16}\.(webm|mp4|mov|m4v)$/;

/** A clip goes to Sign-Speak only after the customer has agreed to its terms. */
export const DraftInput = z.object({ clipPath: z.string().regex(CLIP_PATH), shopId: z.string(), agreed: z.literal(true) });
