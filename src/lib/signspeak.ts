// Minimal client for the Sign-Speak v1 REST API (https://docs.sign-speak.com).
// Server-only: it carries the secret key.

export const SIGNSPEAK_BASE = "https://api.sign-speak.com/v1";

export type JobStatus = "queued" | "in_progress" | "completed" | "failed" | "canceled";

export interface Translation {
  id: string;
  status: JobStatus;
  text: string | null;
  confidence: number | null;
  segments: { id: string; start: number; end: number; text: string }[];
  usage: { input_seconds: number } | null;
  error: { type?: string; code?: string; message?: string } | null;
}

/** A signing avatar video made from English text. `output.url` is short-lived: fetch the generation again for a fresh one. */
export interface Generation {
  id: string;
  status: JobStatus;
  output: { file_id: string; url: string; expires_at: number; mime_type?: string; duration_sec?: number } | null;
  error: { type?: string; code?: string; message?: string } | null;
}

export interface SignSpeakFile {
  id: string;
  status: "processing" | "ready" | "rejected";
  duration_sec: number | null;
  error: { code?: string; message?: string } | null;
}

/** Errors the customer can act on, in plain words. */
export class SignSpeakError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "SignSpeakError";
  }

  /** True when the demo's translation allowance is spent (credits or quota). */
  get allowanceSpent(): boolean {
    return this.status === 402 || this.code === "quota_exceeded" || this.code === "insufficient_credits";
  }
}

type Fetch = typeof fetch;

export const MAX_RETRIES = 2;
export const MAX_RETRY_WAIT_MS = 5_000;

export interface ClientOptions {
  apiKey: string;
  fetch?: Fetch;
  base?: string;
}

/** The avatar and the backdrop: a v2 signer on the app's lit wall colour, which sets off hands and face. */
export const AVATAR = { model: "slg.3.md", avatar: "v2-subject-1", background: "solid", background_color: "#2E6B75" } as const;

export const SHOP_HINT =
  "A customer's question to a small online shop, about an order, delivery, returns, sizes or a product.";

export function createSignSpeak({ apiKey, fetch: f = fetch, base = SIGNSPEAK_BASE }: ClientOptions) {
  if (!apiKey) throw new Error("SIGNSPEAK_API_KEY is not set");
  const auth = { Authorization: `Bearer ${apiKey}` };

  /** Wait before a retry: the server's Retry-After when given, capped so a request never hangs a page. */
  const pause = (res: Response, attempt: number) => {
    const after = Number(res.headers.get("retry-after"));
    const ms = Number.isFinite(after) && after > 0 ? after * 1000 : 500 * 2 ** attempt;
    return new Promise((r) => setTimeout(r, Math.min(ms, MAX_RETRY_WAIT_MS)));
  };

  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const method = (init.method ?? "GET").toUpperCase();
    const headers = { ...auth, ...((init.headers as Record<string, string>) ?? {}) };
    // Only requests that are safe to repeat are retried: reads, deletes, and POSTs that carry an idempotency key.
    const retryable = method !== "POST" || "Idempotency-Key" in headers;
    let res: Response;
    for (let attempt = 0; ; attempt++) {
      res = await f(`${base}${path}`, { ...init, headers });
      if (!retryable || attempt >= MAX_RETRIES || (res.status !== 429 && res.status !== 503)) break;
      await pause(res, attempt);
    }
    const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = (body as { error?: { code?: string; message?: string } }).error ?? {};
      throw new SignSpeakError(res.status, e.code ?? `http_${res.status}`, e.message ?? res.statusText);
    }
    return body as T;
  }

  return {
    /** Upload a clip. The docs require the `purpose` part before the `file` part. */
    async uploadFile(bytes: Blob, filename: string): Promise<SignSpeakFile> {
      const form = new FormData();
      form.append("purpose", "input");
      form.append("file", bytes, filename);
      return call<SignSpeakFile>("/files", { method: "POST", body: form });
    },

    getFile(id: string): Promise<SignSpeakFile> {
      return call<SignSpeakFile>(`/files/${encodeURIComponent(id)}`);
    },

    async deleteFile(id: string): Promise<void> {
      await call(`/files/${encodeURIComponent(id)}`, { method: "DELETE" });
    },

    /** Wait until an uploaded file is ready (usually a few seconds). */
    async waitForFile(id: string, { timeoutMs = 45_000, intervalMs = 1_000 } = {}): Promise<SignSpeakFile> {
      const until = Date.now() + timeoutMs;
      for (;;) {
        const file = await this.getFile(id);
        if (file.status !== "processing") return file;
        if (Date.now() > until) return file;
        await new Promise((r) => setTimeout(r, intervalMs));
      }
    },

    createTranslation(
      fileId: string,
      {
        model = "iris.5.view",
        hint = SHOP_HINT,
        idempotencyKey = crypto.randomUUID(),
        metadata,
      }: { model?: string; hint?: string; idempotencyKey?: string; metadata?: Record<string, string> } = {},
    ): Promise<Translation> {
      return call<Translation>("/sign/translations", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ model, input: { file_id: fileId }, hint, ...(metadata ? { metadata } : {}) }),
      });
    },

    getTranslation(id: string): Promise<Translation> {
      return call<Translation>(`/sign/translations/${encodeURIComponent(id)}`);
    },

    /** Sign English text with the avatar. Runs in the background; poll getGeneration. */
    createGeneration(
      text: string,
      { idempotencyKey = crypto.randomUUID(), metadata }: { idempotencyKey?: string; metadata?: Record<string, string> } = {},
    ): Promise<Generation> {
      return call<Generation>("/sign/generations", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({ ...AVATAR, input: { text }, ...(metadata ? { metadata } : {}) }),
      });
    },

    getGeneration(id: string): Promise<Generation> {
      return call<Generation>(`/sign/generations/${encodeURIComponent(id)}`);
    },

    /** Rate one part of a reading, with what it should have said. Never retried: a repeat could record it twice. */
    async sendFeedback(item: { segment_id: string; rating: "good" | "bad"; correction?: string }): Promise<void> {
      await call("/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
        signal: AbortSignal.timeout(4_000),
      });
    },
  };
}

export type SignSpeak = ReturnType<typeof createSignSpeak>;

/** Turn an API failure into words for the person recording. */
export function explain(err: unknown): string {
  if (err instanceof SignSpeakError) {
    if (err.allowanceSpent) return "This demo has used its translation allowance for now. Please try again tomorrow.";
    if (err.status === 429) return "Lots of people are translating right now. Please try again in a minute.";
    if (err.code === "unsupported_media") return "That video format could not be read. Try recording here instead of uploading.";
    if (err.status === 413) return "That video is too large. Please keep questions under a minute.";
  }
  return "Something went wrong while translating. Please try again.";
}
