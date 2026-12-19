import { randomBytes } from 'node:crypto';
import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	IPollFunctions,
} from 'n8n-workflow';

import type { AttemptRecord, ErrorInfo } from './types';

export const CREDENTIAL_NAME = 'signSpeakApi';
export const DEFAULT_BASE_URL = 'https://api.sign-speak.com/v1';

export type SignSpeakContext = IExecuteFunctions | IPollFunctions | ILoadOptionsFunctions;

/**
 * Time and randomness in one swappable place, so the tests can run the wait
 * loops and backoff without real waiting.
 */
export const clock = {
	now: (): number => Date.now(),
	random: (): number => Math.random(),
	sleep: async (ms: number, signal?: AbortSignal): Promise<void> =>
		await new Promise<void>((resolve, reject) => {
			if (signal?.aborted) {
				reject(new Error('The execution was canceled'));
				return;
			}
			const timer = setTimeout(() => {
				signal?.removeEventListener('abort', onAbort);
				resolve();
			}, ms);
			function onAbort() {
				clearTimeout(timer);
				reject(new Error('The execution was canceled'));
			}
			signal?.addEventListener('abort', onAbort, { once: true });
		}),
};

/** Sleeps, but stops at once if the user cancels the n8n execution. */
export async function pause(ctx: SignSpeakContext, ms: number): Promise<void> {
	const withSignal = ctx as { getExecutionCancelSignal?: () => AbortSignal | undefined };
	const signal =
		typeof withSignal.getExecutionCancelSignal === 'function'
			? withSignal.getExecutionCancelSignal()
			: undefined;
	await clock.sleep(ms, signal);
}

export class SignSpeakApiError extends Error {
	readonly info: ErrorInfo;

	constructor(info: ErrorInfo) {
		super(info.message);
		this.name = 'SignSpeakApiError';
		this.info = info;
	}
}

// ---------------------------------------------------------------------------
// Multipart
// ---------------------------------------------------------------------------

export type MultipartPart =
	| { field: string; text: string }
	| { field: string; filename: string; contentType: string; data: Buffer };

export interface Multipart {
	body: Buffer;
	contentType: string;
}

/**
 * Builds a multipart/form-data body by hand, in the order given.
 *
 * Order matters to Sign-Speak: `POST /files` rejects a request whose `file`
 * part arrives before `purpose` (400, nothing stored). Building the bytes here
 * keeps the order explicit and testable, and avoids a runtime dependency on a
 * form-data library, which n8n community nodes may not have.
 */
export function buildMultipart(parts: MultipartPart[], boundary?: string): Multipart {
	const b = boundary ?? `----n8nSignSpeak${randomBytes(12).toString('hex')}`;
	const chunks: Buffer[] = [];
	for (const part of parts) {
		const name = quote(part.field);
		if ('data' in part) {
			chunks.push(
				Buffer.from(
					`--${b}\r\nContent-Disposition: form-data; name="${name}"; filename="${quote(part.filename)}"\r\n` +
						`Content-Type: ${part.contentType}\r\n\r\n`,
					'utf8',
				),
				part.data,
				Buffer.from('\r\n', 'utf8'),
			);
		} else {
			chunks.push(
				Buffer.from(
					`--${b}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${part.text}\r\n`,
					'utf8',
				),
			);
		}
	}
	chunks.push(Buffer.from(`--${b}--\r\n`, 'utf8'));
	return { body: Buffer.concat(chunks), contentType: `multipart/form-data; boundary=${b}` };
}

function quote(value: string): string {
	return value.replace(/[\r\n]/g, ' ').replace(/"/g, '%22');
}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export interface SignSpeakRequest {
	method: IHttpRequestMethods;
	/** Path under the base URL, e.g. `/sign/translations`. */
	path: string;
	qs?: IDataObject;
	body?: IDataObject;
	multipart?: Multipart;
	/** Sent as `Idempotency-Key`. Only the three job-create endpoints accept it. */
	idempotencyKey?: string;
	/**
	 * Whether sending the request twice is harmless when the first outcome is
	 * unknown (network error, 500). Defaults to true for GET and DELETE, and
	 * for POSTs that carry an Idempotency-Key. A 429 `rate_limited` or a 503 is
	 * always retried: Sign-Speak did not do the work.
	 */
	safeToRepeat?: boolean;
}

export interface SignSpeakResponse<T> {
	statusCode: number;
	headers: Record<string, unknown>;
	body: T;
}

export interface Trace {
	attempts: AttemptRecord[];
}

export function newTrace(): Trace {
	return { attempts: [] };
}

export const RETRY = {
	maxAttempts: 4,
	baseBackoffMs: 1000,
	maxBackoffMs: 20_000,
	/** A longer Retry-After than this is reported, not waited out. */
	maxRetryAfterMs: 60_000,
};

/** Statuses retried only when repeating the request is harmless. */
const RETRY_IF_SAFE = new Set([408, 500, 502, 504]);

export function header(headers: Record<string, unknown> | undefined, name: string): string | undefined {
	if (!headers) return undefined;
	const wanted = name.toLowerCase();
	for (const [k, v] of Object.entries(headers)) {
		if (k.toLowerCase() === wanted && v !== undefined && v !== null) {
			return Array.isArray(v) ? String(v[0]) : String(v);
		}
	}
	return undefined;
}

export function parseRetryAfter(value: string | undefined): number | undefined {
	if (value === undefined || value.trim() === '') return undefined;
	const seconds = Number(value);
	if (Number.isFinite(seconds)) return Math.max(seconds, 0) * 1000;
	const at = Date.parse(value);
	if (!Number.isNaN(at)) return Math.max(at - clock.now(), 0);
	return undefined;
}

function backoffMs(attempt: number): number {
	const ceiling = Math.min(RETRY.baseBackoffMs * 2 ** (attempt - 1), RETRY.maxBackoffMs);
	// Equal jitter: at least half the ceiling, so parallel items spread out
	// without ever retrying immediately.
	return Math.round(ceiling / 2 + (clock.random() * ceiling) / 2);
}

export function parseBody(body: unknown): unknown {
	if (Buffer.isBuffer(body)) body = body.toString('utf8');
	if (typeof body === 'string') {
		const trimmed = body.trim();
		if (trimmed === '') return undefined;
		try {
			return JSON.parse(trimmed);
		} catch {
			return body;
		}
	}
	return body;
}

/** Flattens Sign-Speak's error envelope `{ error: {type, code, message, param}, request_id }`. */
export function normaliseError(
	statusCode: number | undefined,
	body: unknown,
	headers?: Record<string, unknown>,
): ErrorInfo {
	const info: ErrorInfo = { statusCode, message: `HTTP ${statusCode ?? 'error'}` };
	const requestId = header(headers, 'request-id');
	if (requestId) info.requestId = requestId;
	const retryAfter = parseRetryAfter(header(headers, 'retry-after'));
	if (retryAfter !== undefined) info.retryAfterSeconds = Math.ceil(retryAfter / 1000);

	if (body && typeof body === 'object') {
		const b = body as IDataObject;
		const e = b.error;
		if (e && typeof e === 'object') {
			const err = e as IDataObject;
			if (typeof err.type === 'string') info.type = err.type;
			if (typeof err.code === 'string') info.code = err.code;
			if (typeof err.message === 'string') info.message = err.message;
			if (typeof err.param === 'string') info.param = err.param;
		} else if (typeof e === 'string') {
			info.message = e;
		} else if (typeof b.message === 'string') {
			info.message = b.message;
		}
		if (typeof b.request_id === 'string') info.requestId = b.request_id;
		info.raw = body;
	} else if (typeof body === 'string' && body) {
		info.message = body.slice(0, 500);
		info.raw = body;
	}
	return info;
}

/**
 * The one entry point for every Sign-Speak call: auth through n8n's
 * credential helper, Idempotency-Key, retry with backoff that honours
 * Retry-After, and one error shape.
 */
export async function signSpeakRequest<T = unknown>(
	ctx: SignSpeakContext,
	req: SignSpeakRequest,
	trace: Trace = newTrace(),
): Promise<SignSpeakResponse<T>> {
	const credentials = await ctx.getCredentials(CREDENTIAL_NAME);
	const baseUrl = String(credentials.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');

	const headers: IDataObject = { Accept: 'application/json' };
	if (req.idempotencyKey) headers['Idempotency-Key'] = req.idempotencyKey;

	const options: IHttpRequestOptions = {
		method: req.method,
		url: `${baseUrl}${req.path}`,
		headers,
		json: true,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	};
	if (req.qs && Object.keys(req.qs).length) {
		options.qs = req.qs;
		options.arrayFormat = 'repeat';
	}
	if (req.multipart) {
		headers['Content-Type'] = req.multipart.contentType;
		options.body = req.multipart.body;
	} else if (req.body !== undefined) {
		headers['Content-Type'] = 'application/json';
		options.body = req.body;
	}

	const safe =
		req.safeToRepeat ??
		(req.method === 'GET' || req.method === 'DELETE' || Boolean(req.idempotencyKey));

	let last: ErrorInfo = { message: 'Request failed' };
	let made = 0;

	for (let attempt = 1; attempt <= RETRY.maxAttempts; attempt++) {
		made = attempt;
		const record: AttemptRecord = { method: req.method, path: req.path, attempt, outcome: 'ok' };
		trace.attempts.push(record);

		let statusCode: number;
		let resHeaders: Record<string, unknown>;
		let body: unknown;
		try {
			const res = (await ctx.helpers.httpRequestWithAuthentication.call(
				ctx,
				CREDENTIAL_NAME,
				options,
			)) as { statusCode: number; headers?: Record<string, unknown>; body: unknown };
			statusCode = res.statusCode;
			resHeaders = res.headers ?? {};
			body = parseBody(res.body);
		} catch (error) {
			// Transport failure (DNS, socket, TLS): the outcome is unknown.
			last = { message: (error as Error).message || 'Network error', code: 'network_error' };
			if (!safe || attempt === RETRY.maxAttempts) {
				record.outcome = 'failed';
				record.code = 'network_error';
				break;
			}
			record.outcome = 'retried';
			record.code = 'network_error';
			record.waitedMs = backoffMs(attempt);
			await pause(ctx, record.waitedMs);
			continue;
		}

		record.statusCode = statusCode;
		if (statusCode >= 200 && statusCode < 300) {
			return { statusCode, headers: resHeaders, body: body as T };
		}

		last = normaliseError(statusCode, body, resHeaders);
		record.code = last.code;

		const notProcessed =
			(statusCode === 429 && last.code !== 'quota_exceeded') || statusCode === 503;
		const retryable = notProcessed || (safe && RETRY_IF_SAFE.has(statusCode));
		const retryAfterMs = parseRetryAfter(header(resHeaders, 'retry-after'));
		const tooLong = retryAfterMs !== undefined && retryAfterMs > RETRY.maxRetryAfterMs;

		if (!retryable || tooLong || attempt === RETRY.maxAttempts) {
			record.outcome = 'failed';
			break;
		}

		record.outcome = 'retried';
		record.waitedMs = retryAfterMs ?? backoffMs(attempt);
		await pause(ctx, record.waitedMs);
	}

	last.attempts = made;
	throw new SignSpeakApiError(last);
}

/**
 * Downloads a presigned Sign-Speak output URL. Deliberately not authenticated:
 * the URL already carries its signature, and adding our Authorization header
 * to a storage request would leak the API key to the storage host.
 */
export async function downloadPresigned(
	ctx: IExecuteFunctions,
	url: string,
): Promise<Buffer> {
	const data = (await ctx.helpers.httpRequest({
		method: 'GET',
		url,
		encoding: 'arraybuffer',
		json: false,
	})) as Buffer | ArrayBuffer | Uint8Array | string;
	if (Buffer.isBuffer(data)) return data;
	if (typeof data === 'string') return Buffer.from(data, 'binary');
	return Buffer.from(data as ArrayBuffer);
}
