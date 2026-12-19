import { clock, pause, signSpeakRequest } from './transport';
import type { SignSpeakContext, Trace } from './transport';
import type { AsyncResource, SignSpeakFile } from './types';
import { TERMINAL_STATUSES } from './types';

export interface WaitOptions {
	timeoutMs: number;
	initialIntervalMs?: number;
	maxIntervalMs?: number;
	factor?: number;
}

export interface WaitResult<T> {
	resource: T;
	polls: number;
	timedOut: boolean;
	waitedMs: number;
}

export const POLL = {
	jobInitialMs: 2000,
	jobMaxMs: 15_000,
	fileInitialMs: 1000,
	fileMaxMs: 5000,
	factor: 1.5,
};

/**
 * Polls `path` until `isDone`, with a growing interval capped at
 * `maxIntervalMs`, and returns the last state seen when the time runs out.
 */
export async function pollUntil<T>(
	ctx: SignSpeakContext,
	path: string,
	isDone: (resource: T) => boolean,
	opts: WaitOptions,
	trace: Trace,
): Promise<WaitResult<T>> {
	const started = clock.now();
	const deadline = started + opts.timeoutMs;
	let interval = opts.initialIntervalMs ?? POLL.jobInitialMs;
	const max = opts.maxIntervalMs ?? POLL.jobMaxMs;
	const factor = opts.factor ?? POLL.factor;
	let polls = 0;

	for (;;) {
		const res = await signSpeakRequest<T>(ctx, { method: 'GET', path }, trace);
		polls++;
		if (isDone(res.body)) {
			return { resource: res.body, polls, timedOut: false, waitedMs: clock.now() - started };
		}
		const remaining = deadline - clock.now();
		if (remaining <= 0) {
			return { resource: res.body, polls, timedOut: true, waitedMs: clock.now() - started };
		}
		await pause(ctx, Math.min(interval, remaining));
		interval = Math.min(Math.round(interval * factor), max);
	}
}

export async function waitForJob<T extends AsyncResource>(
	ctx: SignSpeakContext,
	path: string,
	timeoutMs: number,
	trace: Trace,
): Promise<WaitResult<T>> {
	return await pollUntil<T>(ctx, path, (r) => TERMINAL_STATUSES.has(String(r?.status)), {
		timeoutMs,
		initialIntervalMs: POLL.jobInitialMs,
		maxIntervalMs: POLL.jobMaxMs,
	}, trace);
}

export async function waitForFile(
	ctx: SignSpeakContext,
	fileId: string,
	timeoutMs: number,
	trace: Trace,
): Promise<WaitResult<SignSpeakFile>> {
	return await pollUntil<SignSpeakFile>(
		ctx,
		`/files/${encodeURIComponent(fileId)}`,
		(f) => f?.status !== 'processing',
		{ timeoutMs, initialIntervalMs: POLL.fileInitialMs, maxIntervalMs: POLL.fileMaxMs },
		trace,
	);
}
