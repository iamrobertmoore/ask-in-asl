// A tiny document store. Vercel Blob (private) in production, memory in tests and local dev.
import { del, get, list, put } from "@vercel/blob";

export interface Store {
  putJSON(path: string, value: unknown): Promise<void>;
  getJSON<T>(path: string): Promise<T | null>;
  list(prefix: string): Promise<string[]>;
  remove(paths: string[]): Promise<void>;
  /** Raw bytes of a stored file (a clip), or null. */
  getBytes(path: string): Promise<{ bytes: Blob; contentType: string } | null>;
}

export function memoryStore(): Store & { files: Map<string, { bytes: Blob; contentType: string }> } {
  const docs = new Map<string, string>();
  const files = new Map<string, { bytes: Blob; contentType: string }>();
  return {
    files,
    async putJSON(path, value) {
      docs.set(path, JSON.stringify(value));
    },
    async getJSON<T>(path: string) {
      const v = docs.get(path);
      return v === undefined ? null : (JSON.parse(v) as T);
    },
    async list(prefix) {
      return [...docs.keys(), ...files.keys()].filter((k) => k.startsWith(prefix)).sort();
    },
    async remove(paths) {
      for (const p of paths) {
        docs.delete(p);
        files.delete(p);
      }
    },
    async getBytes(path) {
      return files.get(path) ?? null;
    },
  };
}

export function blobStore(): Store {
  return {
    async putJSON(path, value) {
      await put(path, JSON.stringify(value), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true,
        cacheControlMaxAge: 60,
      });
    },
    async getJSON<T>(path: string) {
      const r = await get(path, { access: "private", useCache: false }).catch(() => null);
      if (!r || r.statusCode !== 200) return null;
      return (await new Response(r.stream).json()) as T;
    },
    async list(prefix) {
      const out: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor, limit: 1000 });
        out.push(...page.blobs.map((b) => b.pathname));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return out.sort();
    },
    async remove(paths) {
      if (paths.length) await del(paths);
    },
    async getBytes(path) {
      const r = await get(path, { access: "private", useCache: false }).catch(() => null);
      if (!r || r.statusCode !== 200) return null;
      const bytes = await new Response(r.stream).blob();
      return { bytes, contentType: r.blob.contentType };
    },
  };
}

let shared: Store | null = null;
/** The store for this process: Blob when a token is configured, memory otherwise. */
export function store(): Store {
  if (!shared) shared = process.env.BLOB_READ_WRITE_TOKEN ? blobStore() : memoryStore();
  return shared;
}
