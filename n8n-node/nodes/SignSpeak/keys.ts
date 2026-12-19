import { createHash, randomUUID } from 'node:crypto';
import type { IExecuteFunctions } from 'n8n-workflow';

/** JSON with object keys sorted, so equal requests hash equally. */
export function stableStringify(value: unknown): string {
	if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
	if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
	const obj = value as Record<string, unknown>;
	return `{${Object.keys(obj)
		.filter((k) => obj[k] !== undefined)
		.sort()
		.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
		.join(',')}}`;
}

export function shortHash(input: string | Buffer, length = 16): string {
	return createHash('sha256').update(input).digest('hex').slice(0, length);
}

/**
 * A key that is the same every time this node handles this item in this
 * execution: n8n's "Retry On Fail" re-runs the node with the same execution
 * ID, node and item index, so it lands on the same key.
 */
export function requestKeyBase(ctx: IExecuteFunctions, itemIndex: number, operation: string): string {
	let executionId: string | undefined;
	try {
		executionId = ctx.getExecutionId();
	} catch {
		executionId = undefined;
	}
	const node = ctx.getNode();
	const nodeRef = shortHash(String(node.id ?? node.name), 8);
	// Without an execution ID (rare) keys are random per run: our own retries
	// inside this run still share one, which is the case that matters most.
	const exec = executionId ? String(executionId) : `run-${randomUUID()}`;
	return `n8n-${exec}-${nodeRef}-${operation}-${itemIndex}`.replace(/[^\x21-\x7e]/g, '_');
}

/**
 * The Idempotency-Key header: base plus a hash of the exact body.
 *
 * Sign-Speak answers "same key, different body" with 422
 * idempotency_key_reused, so the body is part of the key. A retry of the same
 * request replays the first job and is not billed again; a different request
 * from the same item (a loop, or a re-upload with a new file_id) gets its own
 * key instead of an error.
 */
export function idempotencyKeyFor(base: string, body: unknown): string {
	return `${base}-${shortHash(stableStringify(body), 12)}`.slice(0, 255);
}
