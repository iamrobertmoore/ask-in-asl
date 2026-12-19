/**
 * Local mirrors of the Sign-Speak v1 REST contract (https://docs.sign-speak.com,
 * OpenAPI 1.0.0-draft). Declared here rather than imported because n8n community
 * nodes may not have runtime dependencies. test/conformance.test.js checks the
 * requests this package sends against a saved copy of the published spec.
 */

export type JobStatus = 'queued' | 'in_progress' | 'completed' | 'failed' | 'canceled';

export const TERMINAL_STATUSES: ReadonlySet<string> = new Set(['completed', 'failed', 'canceled']);

export interface ApiErrorObject {
	type?: string;
	code?: string;
	message?: string;
	param?: string | null;
}

export interface Segment {
	id: string;
	start: number;
	end: number;
	text: string;
}

export interface OutputMedia {
	file_id: string;
	url: string;
	expires_at: number;
	mime_type?: string;
	duration_sec?: number;
}

export interface AsyncResource {
	id: string;
	object: string;
	status: JobStatus;
	created_at: number;
	started_at?: number | null;
	completed_at?: number | null;
	error?: ApiErrorObject | null;
	metadata?: Record<string, unknown> | null;
}

export interface SignTranslation extends AsyncResource {
	object: 'sign.translation';
	model: string;
	text?: string | null;
	confidence?: number | null;
	segments?: Segment[];
	caption_file?: OutputMedia | null;
	usage?: { input_seconds: number } | null;
}

export interface SignGeneration extends AsyncResource {
	object: 'sign.generation';
	model: string;
	output?: OutputMedia | null;
	segments?: Segment[];
	usage?: { input_seconds: number } | null;
}

export interface SignSpeakFile {
	id: string;
	object: 'file';
	bytes: number;
	status: 'processing' | 'ready' | 'rejected';
	purpose: 'input' | 'fine_tune';
	mime_type?: string | null;
	duration_sec?: number | null;
	error?: ApiErrorObject | null;
	created_at: number;
	expires_at?: number | null;
}

export interface ListResponse<T> {
	object: 'list';
	data: T[];
	first_id?: string | null;
	last_id?: string | null;
	has_more: boolean;
}

/** One HTTP attempt, kept so the output shows retries doing real work. */
export interface AttemptRecord {
	method: string;
	path: string;
	attempt: number;
	statusCode?: number;
	outcome: 'ok' | 'retried' | 'failed';
	code?: string;
	waitedMs?: number;
}

/** A Sign-Speak error flattened to one shape. */
export interface ErrorInfo {
	statusCode?: number;
	type?: string;
	code?: string;
	message: string;
	param?: string | null;
	requestId?: string;
	retryAfterSeconds?: number;
	attempts?: number;
	raw?: unknown;
}
