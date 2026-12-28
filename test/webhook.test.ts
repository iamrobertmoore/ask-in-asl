import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { messagePayload, deliverWebhook, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "@/lib/webhook";
import type { Message } from "@/lib/messages";

const message: Message = {
  id: "msg_1",
  shopId: "demo",
  inboxId: "inb_secret",
  createdAt: "2026-12-19T12:00:00.000Z",
  machineEnglish: "Do you live in New York?",
  english: "Do you ship to New York?",
  edited: true,
  clipPath: null,
  customer: { name: "Sam", email: "sam@example.com" },
  deleteTokenHash: "hash_secret",
  reply: null,
  delivery: { toShop: "demo-inbox", toCustomer: "not-yet" },
};

describe("approved message webhook", () => {
  const payload = messagePayload(message, "Juniper & Thread", { clipUrl: null, replyUrl: "https://x/inbox#msg_1" });

  it("sends the approved English, marks the edit, and leaks no secrets", () => {
    expect(payload.english).toBe("Do you ship to New York?");
    expect(payload.machine_english).toBe("Do you live in New York?");
    expect(payload.edited).toBe(true);
    const json = JSON.stringify(payload);
    expect(json).not.toContain("inb_secret");
    expect(json).not.toContain("hash_secret");
  });

  it("never calls a message approved when the signer wasn't sure", () => {
    const links = { clipUrl: null, replyUrl: "https://x/inbox#msg_1" };
    expect(payload).toMatchObject({ type: "message.approved", checked: true });
    expect(messagePayload({ ...message, checked: false }, "Juniper & Thread", links)).toMatchObject({ type: "message.unchecked", checked: false });
  });

  it("signs timestamp and body so the receiver can verify it", async () => {
    let seen: { headers: Record<string, string>; body: string } | null = null;
    const f = (async (_u: string, init: RequestInit) => {
      seen = { headers: init.headers as Record<string, string>, body: init.body as string };
      return new Response(null, { status: 200 });
    }) as typeof fetch;
    const r = await deliverWebhook("https://hooks.example/n8n", "s3cret", payload, { fetch: f, now: () => 1_800_000_000_000 });
    expect(r.delivered).toBe(true);
    const { headers, body } = seen!;
    expect(headers[TIMESTAMP_HEADER]).toBe("1800000000");
    const expected = createHmac("sha256", "s3cret").update(`1800000000.${body}`).digest("hex");
    expect(headers[SIGNATURE_HEADER]).toBe(`sha256=${expected}`);
  });

  it("reports failure instead of throwing when the receiver is down", async () => {
    const f = (async () => {
      throw new Error("ECONNREFUSED");
    }) as typeof fetch;
    expect(await deliverWebhook("https://down.example", "s", payload, { fetch: f })).toEqual({ delivered: false });
  });
});
