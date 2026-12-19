import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { toNodeError } from './errors';
import { clock, signSpeakRequest } from './transport';
import type { ListResponse, SignTranslation } from './types';
import type { WatermarkState } from './watermark';
import { baseline, isInitialised, selectNew } from './watermark';

export const TRIGGER_LIMITS = { pageSize: 100, maxPages: 10 };

const STATUSES: Record<string, string[]> = {
	completed: ['completed'],
	completedOrFailed: ['completed', 'failed'],
	failed: ['failed'],
};

/**
 * Starts a workflow each time a sign translation finishes.
 *
 * Sign-Speak does send webhooks, but endpoints are registered by Sign-Speak
 * staff by email, so a self-serve n8n user cannot subscribe one. This polls
 * the translation list instead and emits each finished translation once.
 */
export class SignSpeakTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Sign-Speak Trigger',
		name: 'signSpeakTrigger',
		icon: 'file:signspeak.svg',
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when a Sign-Speak sign translation finishes',
		defaults: { name: 'Sign-Speak Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'signSpeakApi', required: true }],
		properties: [
			{
				displayName:
					'Only translations created with this same API key are visible, so use the key of the app or workflow that submits the videos',
				name: 'keyNotice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				default: 'completed',
				options: [
					{
						name: 'Translation Completed',
						value: 'completed',
						description: 'English text is ready',
					},
					{
						name: 'Translation Completed or Failed',
						value: 'completedOrFailed',
						description: 'Also fire for failures, so you can tell the sender to try again',
					},
					{
						name: 'Translation Failed',
						value: 'failed',
						description: 'Only failures',
					},
				],
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Lookback (Hours)',
						name: 'lookbackHours',
						type: 'number',
						default: 6,
						typeOptions: { minValue: 1 },
						description:
							'How far back by creation time to look for jobs that have only just finished. Long videos take longer, so raise it if you translate videos over an hour.',
					},
				],
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const event = this.getNodeParameter('event', 'completed') as string;
		const options = this.getNodeParameter('options', {}) as IDataObject;
		const statuses = STATUSES[event] ?? STATUSES.completed;
		const lookbackSeconds = Math.max(1, Number(options.lookbackHours ?? 6)) * 3600;
		const nowSeconds = Math.floor(clock.now() / 1000);

		const manual = this.getMode() === 'manual';
		const state = this.getWorkflowStaticData('node') as WatermarkState & IDataObject;
		const firstRun = !isInitialised(state);

		let found: SignTranslation[];
		try {
			found = [];
			for (const status of statuses) {
				found.push(
					...(await fetchFinished(
						this,
						status,
						manual || firstRun ? undefined : (state.watermark as number) - lookbackSeconds,
						manual || firstRun ? 1 : TRIGGER_LIMITS.maxPages,
					)),
				);
			}
		} catch (error) {
			throw toNodeError(this.getNode(), error);
		}

		if (manual) {
			// "Fetch Test Event" shows the newest match without moving the watermark.
			const newest = [...found].sort((a, b) => (b.completed_at ?? 0) - (a.completed_at ?? 0))[0];
			return newest ? [[{ json: newest as unknown as IDataObject }]] : null;
		}

		if (firstRun) {
			Object.assign(state, baseline(found, nowSeconds));
			return null;
		}

		const { emit, next } = selectNew(state, found);
		state.watermark = next.watermark;
		state.recent = next.recent;

		if (emit.length === 0) return null;
		return [emit.map((t) => ({ json: t as unknown as IDataObject }))];
	}
}

/**
 * Reads finished translations newest first, page by page, until it passes
 * jobs created before `createdSince`, the end of the list, or `maxPages`.
 */
async function fetchFinished(
	ctx: IPollFunctions,
	status: string,
	createdSince: number | undefined,
	maxPages: number,
): Promise<SignTranslation[]> {
	const out: SignTranslation[] = [];
	let after: string | undefined;
	for (let page = 0; page < maxPages; page++) {
		const qs: IDataObject = { status, limit: TRIGGER_LIMITS.pageSize };
		if (after) qs.after = after;
		const res = await signSpeakRequest<ListResponse<SignTranslation>>(ctx, {
			method: 'GET',
			path: '/sign/translations',
			qs,
		});
		const data = res.body?.data ?? [];
		out.push(...data);
		after = res.body?.last_id ?? data[data.length - 1]?.id;
		const oldest = data[data.length - 1]?.created_at;
		if (!res.body?.has_more || !after || data.length === 0) break;
		if (createdSince === undefined || (typeof oldest === 'number' && oldest < createdSince)) break;
	}
	return out;
}
