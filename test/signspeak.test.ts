import { describe, expect, it } from "vitest";
import { AVATAR, createSignSpeak, explain, SignSpeakError, SHOP_HINT } from "@/lib/signspeak";

function fakeFetch(routes: Record<string, (init: RequestInit) => [number, unknown]>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    const key = `${init.method ?? "GET"} ${url.replace("https://api.sign-speak.com/v1", "")}`;
    const route = routes[key];
    if (!route) return new Response(JSON.stringify({ error: { code: "not_found" } }), { status: 404 });
    const [status, body] = route(init);
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("Sign-Speak client", () => {
  it("sends the bearer key and the purpose part before the file part", async () => {
    const { f, calls } = fakeFetch({ "POST /files": () => [201, { id: "file_1", status: "processing" }] });
    const ss = createSignSpeak({ apiKey: "s8k_sk_test", fetch: f });
    const file = await ss.uploadFile(new Blob(["x"], { type: "video/mp4" }), "q.mp4");
    expect(file.id).toBe("file_1");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer s8k_sk_test");
    const keys = [...(calls[0].init.body as FormData).keys()];
    expect(keys).toEqual(["purpose", "file"]);
  });

  it("asks for a translation with the shop hint by default", async () => {
    const { f, calls } = fakeFetch({ "POST /sign/translations": () => [202, { id: "slrtx_1", status: "queued" }] });
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    await ss.createTranslation("file_1");
    const body = JSON.parse(calls[0].init.body as string);
    expect(body).toEqual({ model: "iris.5.view", input: { file_id: "file_1" }, hint: SHOP_HINT });
  });

  it("waits for a processing file to become ready", async () => {
    let n = 0;
    const { f } = fakeFetch({ "GET /files/file_1": () => [200, { id: "file_1", status: ++n < 3 ? "processing" : "ready" }] });
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    const file = await ss.waitForFile("file_1", { intervalMs: 1 });
    expect(file.status).toBe("ready");
    expect(n).toBe(3);
  });

  it("turns spent credit into a plain sentence", async () => {
    const { f } = fakeFetch({
      "POST /sign/translations": () => [402, { error: { code: "insufficient_credits", message: "no credit" } }],
    });
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    const err = await ss.createTranslation("file_1").catch((e) => e);
    expect(err).toBeInstanceOf(SignSpeakError);
    expect(err.allowanceSpent).toBe(true);
    expect(explain(err)).toMatch(/allowance/);
  });

  it("signs English with the v2 avatar on the wall colour, with an idempotency key", async () => {
    const { f, calls } = fakeFetch({ "POST /sign/generations": () => [202, { id: "slggen_1", status: "queued", output: null }] });
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    const job = await ss.createGeneration("Yes, we ship to New York.", { idempotencyKey: "reply-1" });
    expect(job.id).toBe("slggen_1");
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ ...AVATAR, input: { text: "Yes, we ship to New York." } });
    expect((calls[0].init.headers as Record<string, string>)["Idempotency-Key"]).toBe("reply-1");
  });

  it("retries a busy generation request because it carries an idempotency key", async () => {
    let n = 0;
    const { f } = fakeFetch({
      "POST /sign/generations": () => (++n === 1 ? [503, { error: { code: "busy" } }] : [202, { id: "slggen_2", status: "queued" }]),
    });
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    expect((await ss.createGeneration("Hi")).id).toBe("slggen_2");
    expect(n).toBe(2);
  });

  it("refuses to start without a key", () => {
    expect(() => createSignSpeak({ apiKey: "" })).toThrow(/SIGNSPEAK_API_KEY/);
  });
});

describe("retries", () => {
  it("retries a read after 429 and honours Retry-After", async () => {
    const calls: number[] = [];
    const f = (async () => {
      calls.push(Date.now());
      if (calls.length === 1) return new Response("{}", { status: 429, headers: { "retry-after": "0" } });
      return Response.json({ id: "file_1", status: "ready", duration_sec: 3, error: null });
    }) as typeof fetch;
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    expect((await ss.getFile("file_1")).status).toBe("ready");
    expect(calls).toHaveLength(2);
  });

  it("never retries an upload, which has no idempotency key", async () => {
    let n = 0;
    const f = (async () => {
      n++;
      return new Response(JSON.stringify({ error: { code: "rate_limited" } }), { status: 429 });
    }) as typeof fetch;
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    await expect(ss.uploadFile(new Blob(["x"]), "a.webm")).rejects.toMatchObject({ status: 429 });
    expect(n).toBe(1);
  });

  it("sends an idempotency key on every translation and retries 503 at most twice", async () => {
    const keys: string[] = [];
    const f = (async (_u: string, init: RequestInit) => {
      keys.push((init.headers as Record<string, string>)["Idempotency-Key"]);
      return new Response("{}", { status: 503, headers: { "retry-after": "0" } });
    }) as typeof fetch;
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    await expect(ss.createTranslation("file_1")).rejects.toMatchObject({ status: 503 });
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(/[0-9a-f-]{36}/);
  });

  it("rates a part of a reading once, with the signer's correction", async () => {
    const { f, calls } = fakeFetch({ "POST /feedback": () => [201, { id: "fb_1", object: "feedback" }] });
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    await ss.sendFeedback({ segment_id: "seg_1", rating: "bad", correction: "When I sent in my order." });
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ segment_id: "seg_1", rating: "bad", correction: "When I sent in my order." });
    expect(calls[0].init.headers as Record<string, string>).not.toHaveProperty("Idempotency-Key");
  });

  it("does not repeat feedback after a 503", async () => {
    const { f, calls } = fakeFetch({ "POST /feedback": () => [503, { error: { code: "unavailable" } }] });
    const ss = createSignSpeak({ apiKey: "k", fetch: f });
    await expect(ss.sendFeedback({ segment_id: "seg_1", rating: "good" })).rejects.toBeInstanceOf(SignSpeakError);
    expect(calls).toHaveLength(1);
  });
});
