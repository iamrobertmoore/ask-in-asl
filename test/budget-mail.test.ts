import { afterEach, describe, expect, it, vi } from "vitest";
import { memoryStore } from "@/lib/store";
import { DAILY_SECONDS, reserve, VISITOR_DAILY_TRANSLATIONS } from "@/lib/budget";
import { customerEmail, sendMail, shopEmail } from "@/lib/mail";

describe("budget", () => {
  const now = new Date("2026-12-19T12:00:00Z");
  it("stops the whole demo at the daily allowance", async () => {
    const s = memoryStore();
    expect(await reserve(s, "v1", DAILY_SECONDS - 10, now)).toEqual({ ok: true });
    expect(await reserve(s, "v2", 20, now)).toEqual({ ok: false, reason: "demo-allowance" });
    expect(await reserve(s, "v2", 20, new Date("2026-12-20T00:00:01Z"))).toEqual({ ok: true });
  });
  it("stops one visitor at their daily count", async () => {
    const s = memoryStore();
    for (let i = 0; i < VISITOR_DAILY_TRANSLATIONS; i++) expect((await reserve(s, "v1", 1, now)).ok).toBe(true);
    expect(await reserve(s, "v1", 1, now)).toEqual({ ok: false, reason: "visitor-allowance" });
    expect((await reserve(s, "v2", 1, now)).ok).toBe(true);
  });
});

describe("mail", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("sends nothing and says so when no key is configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await sendMail({ to: "a@example.com", subject: "s", text: "t" })).toEqual({ sent: false, reason: "not-configured" });
  });
  it("sets reply-to so the shop's reply reaches the customer", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("MAIL_FROM", "Shop <shop@example.com>");
    let sent: Record<string, unknown> = {};
    const f = (async (_u: string, init: RequestInit) => {
      sent = JSON.parse(init.body as string);
      return new Response(JSON.stringify({ id: "em_1" }), { status: 200 });
    }) as unknown as typeof fetch;
    const r = await sendMail({ to: "shop@example.com", subject: "s", text: "t", replyTo: "cust@example.com" }, f);
    expect(r).toEqual({ sent: true, id: "em_1" });
    expect(sent.reply_to).toBe("cust@example.com");
  });
  it("tells the shop whether the signer corrected the English and escapes HTML", () => {
    const e = shopEmail({ shopName: "Demo Shop", english: "<b>Hi</b>", edited: true, customerName: null, clipUrl: null, replyUrl: "https://x/r" });
    expect(e.text).toContain("corrected it");
    expect(e.html).toContain("&lt;b&gt;Hi&lt;/b&gt;");
    expect(e.text).toContain("text only");
  });
  it("gives the customer the reply and their delete link", () => {
    const e = customerEmail({ shopName: "Demo Shop", question: "Q", reply: "A", messageUrl: "https://x/m/1#t" });
    expect(e.text).toContain("https://x/m/1#t");
  });
});
