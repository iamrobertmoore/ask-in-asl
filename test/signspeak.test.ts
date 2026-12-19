import { describe, expect, it } from "vitest";
import { createSignSpeak, explain, SignSpeakError, SHOP_HINT } from "@/lib/signspeak";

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
    expect(body).toEqual({ model: "iris.5.glance", input: { file_id: "file_1" }, hint: SHOP_HINT });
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

  it("refuses to start without a key", () => {
    expect(() => createSignSpeak({ apiKey: "" })).toThrow(/SIGNSPEAK_API_KEY/);
  });
});
