/**
 * Exactly-once bookkeeping for the polling trigger, kept pure so it can be
 * tested without n8n.
 *
 * Sign-Speak lists jobs newest first by creation, not by completion, and
 * `completed_at` is whole seconds, so ordering alone cannot say what is new.
 * The state keeps a watermark (the latest `completed_at` already emitted) and
 * the IDs emitted within a short grace window below it. A job is new when it
 * finished inside that window and its ID has not been emitted. The grace
 * window covers jobs that finish in the same second, and jobs whose record
 * becomes visible a moment after a later one.
 */

export interface WatermarkState {
	/** Latest completed_at (Unix seconds) emitted so far. */
	watermark?: number;
	/** IDs emitted near the watermark, with their completed_at. */
	recent?: Record<string, number>;
}

export interface Finished {
	id: string;
	completed_at?: number | null;
}

export const GRACE_SECONDS = 120;

export function isInitialised(state: WatermarkState): boolean {
	return typeof state.watermark === 'number';
}

/** First activation: adopt what already exists as seen, emit nothing. */
export function baseline<T extends Finished>(items: T[], nowSeconds: number): WatermarkState {
	const times = items.map((t) => t.completed_at).filter((v): v is number => typeof v === 'number');
	const watermark = times.length ? Math.max(...times) : nowSeconds;
	const recent: Record<string, number> = {};
	for (const t of items) {
		if (typeof t.completed_at === 'number' && t.completed_at >= watermark - GRACE_SECONDS) {
			recent[t.id] = t.completed_at;
		}
	}
	return { watermark, recent };
}

export function selectNew<T extends Finished>(
	state: WatermarkState,
	items: T[],
): { emit: T[]; next: WatermarkState } {
	const watermark = state.watermark ?? 0;
	const recent = { ...(state.recent ?? {}) };
	const floor = watermark - GRACE_SECONDS;

	const seen = new Set<string>();
	const emit = items
		.filter((t) => {
			if (typeof t.completed_at !== 'number' || !t.id) return false;
			if (t.completed_at < floor || t.id in recent || seen.has(t.id)) return false;
			seen.add(t.id);
			return true;
		})
		.sort((a, b) => (a.completed_at as number) - (b.completed_at as number) || a.id.localeCompare(b.id));

	let next = watermark;
	for (const t of emit) {
		next = Math.max(next, t.completed_at as number);
		recent[t.id] = t.completed_at as number;
	}
	for (const [id, at] of Object.entries(recent)) {
		if (at < next - GRACE_SECONDS) delete recent[id];
	}
	return { emit, next: { watermark: next, recent } };
}
