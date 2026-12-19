import type { IBinaryKeyData, IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { explainJobFailure } from './errors';
import { idempotencyKeyFor, requestKeyBase, shortHash, stableStringify } from './keys';
import { waitForFile, waitForJob } from './polling';
import {
	buildMultipart,
	clock,
	downloadPresigned,
	header,
	newTrace,
	signSpeakRequest,
} from './transport';
import type { Trace } from './transport';
import type {
	ListResponse,
	SignGeneration,
	SignSpeakFile,
	SignTranslation,
} from './types';
import { TERMINAL_STATUSES } from './types';

type Out = INodeExecutionData[];

/** Metadata keys this node adds to jobs it creates. */
export const META_REQUEST = 'n8n_request';
export const META_FILE = 'n8n_file_id';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function parseMetadata(ctx: IExecuteFunctions, raw: unknown, i: number): IDataObject {
	if (raw === undefined || raw === null || raw === '') return {};
	let value = raw;
	if (typeof raw === 'string') {
		try {
			value = JSON.parse(raw);
		} catch {
			throw new NodeOperationError(ctx.getNode(), 'Metadata is not valid JSON', { itemIndex: i });
		}
	}
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		throw new NodeOperationError(ctx.getNode(), 'Metadata must be a JSON object', {
			itemIndex: i,
			description: 'For example {"order_id": "o_123"}',
		});
	}
	return value as IDataObject;
}

function traceInfo(trace: Trace): IDataObject {
	return {
		attempts: trace.attempts as unknown as IDataObject[],
		retried: trace.attempts.some((a) => a.outcome === 'retried'),
	};
}

function seconds(value: unknown, fallback: number): number {
	const n = Number(value);
	return (Number.isFinite(n) && n > 0 ? n : fallback) * 1000;
}

/** Accepts an ISO date, a Luxon DateTime, or Unix seconds or milliseconds. */
export function toUnixSeconds(value: unknown): number | undefined {
	if (value === undefined || value === null || value === '') return undefined;
	if (typeof value === 'object' && typeof (value as { toMillis?: unknown }).toMillis === 'function') {
		return Math.floor((value as { toMillis: () => number }).toMillis() / 1000);
	}
	if (value instanceof Date) return Math.floor(value.getTime() / 1000);
	const asNumber = typeof value === 'number' ? value : /^\d+(\.\d+)?$/.test(String(value)) ? Number(value) : NaN;
	if (Number.isFinite(asNumber)) {
		return Math.floor(asNumber > 1e12 ? asNumber / 1000 : asNumber);
	}
	const parsed = Date.parse(String(value));
	return Number.isNaN(parsed) ? undefined : Math.floor(parsed / 1000);
}

function extensionFor(mime: string | undefined, fallback: string): string {
	if (!mime) return fallback;
	if (mime.includes('quicktime')) return 'mov';
	if (mime.includes('mp4')) return 'mp4';
	if (mime.includes('subrip')) return 'srt';
	if (mime.includes('vtt')) return 'vtt';
	return fallback;
}

async function uploadBinary(
	ctx: IExecuteFunctions,
	data: Buffer,
	fileName: string,
	mimeType: string,
	trace: Trace,
): Promise<SignSpeakFile> {
	// `purpose` must come before `file`, or Sign-Speak answers 400.
	const multipart = buildMultipart([
		{ field: 'purpose', text: 'input' },
		{ field: 'file', filename: fileName, contentType: mimeType, data },
	]);
	const res = await signSpeakRequest<SignSpeakFile>(
		ctx,
		// Uploads are free, but a repeat after an unknown outcome leaves an
		// orphan copy of the video, so only retry when it was clearly refused.
		{ method: 'POST', path: '/files', multipart, safeToRepeat: false },
		trace,
	);
	return res.body;
}

function rejectedFileError(ctx: IExecuteFunctions, file: SignSpeakFile, i: number): NodeOperationError {
	return new NodeOperationError(ctx.getNode(), 'Sign-Speak rejected the uploaded file', {
		itemIndex: i,
		description: [
			'It is not media Sign-Speak accepts, or it is longer than 4 hours. Send a common video format such as MP4 (H.264) or WebM.',
			file.error?.message ? `Sign-Speak said: ${file.error.message}` : '',
			file.error?.code ? `[${file.error.code}]` : '',
		]
			.filter(Boolean)
			.join(' '),
	});
}

async function deleteFileQuietly(
	ctx: IExecuteFunctions,
	fileId: string,
	trace: Trace,
	info: IDataObject,
): Promise<void> {
	try {
		await signSpeakRequest(ctx, { method: 'DELETE', path: `/files/${encodeURIComponent(fileId)}` }, trace);
		info.inputFileDeleted = true;
	} catch (error) {
		info.inputFileDeleted = false;
		info.inputFileDeleteError = (error as Error).message;
	}
}

async function captionsBinary(
	ctx: IExecuteFunctions,
	translation: SignTranslation,
	property: string,
): Promise<IBinaryKeyData | undefined> {
	const caption = translation.caption_file;
	if (translation.status !== 'completed' || !caption?.url) return undefined;
	const data = await downloadPresigned(ctx, caption.url);
	const ext = extensionFor(caption.mime_type, 'txt');
	const mime = caption.mime_type ?? (ext === 'vtt' ? 'text/vtt' : 'application/x-subrip');
	return { [property]: await ctx.helpers.prepareBinaryData(data, `${translation.id}.${ext}`, mime) };
}

// ---------------------------------------------------------------------------
// Sign Translation
// ---------------------------------------------------------------------------

/**
 * Looks for the translation an earlier try of this same item already started.
 *
 * Binary inputs are uploaded first, and every upload gets a new file_id, so a
 * retried item sends a different body and the Idempotency-Key alone cannot
 * recognise it. The node tags each job's metadata with a key derived from the
 * execution, node, item, video bytes and settings, and checks the newest jobs
 * for that tag before uploading again.
 */
async function findEarlierTranslation(
	ctx: IExecuteFunctions,
	tag: string,
	trace: Trace,
): Promise<SignTranslation | undefined> {
	const res = await signSpeakRequest<ListResponse<SignTranslation>>(
		ctx,
		{ method: 'GET', path: '/sign/translations', qs: { limit: 20 } },
		trace,
	);
	return (res.body?.data ?? []).find(
		(t) => t.metadata?.[META_REQUEST] === tag && t.status !== 'failed' && t.status !== 'canceled',
	);
}

export async function translate(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const inputSource = ctx.getNodeParameter('inputSource', i, 'binary') as string;
	const model = ctx.getNodeParameter('model', i, 'iris.5.glance') as string;
	const hint = String(ctx.getNodeParameter('hint', i, '') ?? '').trim();
	const responseFormat = ctx.getNodeParameter('responseFormat', i, 'json') as string;
	const wait = ctx.getNodeParameter('waitForCompletion', i, true) as boolean;
	const options = ctx.getNodeParameter('options', i, {}) as IDataObject;

	const trace = newTrace();
	const info: IDataObject = {};
	const userKey = options.idempotencyKey ? String(options.idempotencyKey) : '';
	const base = userKey || requestKeyBase(ctx, i, 'translate');
	const userMetadata = parseMetadata(ctx, options.metadata, i);
	const settings = { model, hint, responseFormat, metadata: userMetadata };

	let input: IDataObject | undefined;
	let tag: string;
	let uploadedFileId: string | undefined;
	let translation: SignTranslation | undefined;

	if (inputSource === 'binary') {
		const property = ctx.getNodeParameter('binaryPropertyName', i, 'data') as string;
		const binary = ctx.helpers.assertBinaryData(i, property);
		const data = await ctx.helpers.getBinaryDataBuffer(i, property);
		tag = `n8n-${shortHash(`${base}|${shortHash(data, 64)}|${stableStringify(settings)}`, 24)}`;

		if (options.reuseEarlierJob !== false) {
			translation = await findEarlierTranslation(ctx, tag, trace);
			if (translation) {
				info.reusedEarlierJob = true;
				const earlierFile = translation.metadata?.[META_FILE];
				if (typeof earlierFile === 'string') uploadedFileId = earlierFile;
			}
		}

		if (!translation) {
			const file = await uploadBinary(
				ctx,
				data,
				binary.fileName || 'video',
				binary.mimeType || 'application/octet-stream',
				trace,
			);
			uploadedFileId = file.id;
			info.uploadedFileId = file.id;
			let ready = file;
			if (file.status === 'processing') {
				const waited = await waitForFile(
					ctx,
					file.id,
					seconds(options.fileReadyTimeoutSeconds, 120),
					trace,
				);
				ready = waited.resource;
				if (waited.timedOut && ready.status === 'processing') {
					throw new NodeOperationError(ctx.getNode(), 'The uploaded video is still processing', {
						itemIndex: i,
						description: `Sign-Speak had not finished checking file ${file.id} after ${Math.round(
							waited.waitedMs / 1000,
						)} s. Raise "File Ready Timeout", or translate it later with Input set to Uploaded File ID.`,
					});
				}
			}
			if (ready.status === 'rejected') throw rejectedFileError(ctx, ready, i);
			input = { file_id: file.id };
		}
	} else if (inputSource === 'url') {
		const url = String(ctx.getNodeParameter('videoUrl', i, '')).trim();
		if (!/^https:\/\//i.test(url)) {
			throw new NodeOperationError(ctx.getNode(), 'Video URL must start with https://', {
				itemIndex: i,
				description: 'Sign-Speak only fetches https links on port 443. Or send the video as a binary file.',
			});
		}
		input = { url };
		tag = `n8n-${shortHash(`${base}|${url}|${stableStringify(settings)}`, 24)}`;
	} else {
		const fileId = String(ctx.getNodeParameter('fileId', i, '')).trim();
		if (!fileId) throw new NodeOperationError(ctx.getNode(), 'File ID is empty', { itemIndex: i });
		input = { file_id: fileId };
		tag = `n8n-${shortHash(`${base}|${fileId}|${stableStringify(settings)}`, 24)}`;
	}

	if (!translation && input) {
		const metadata: IDataObject = { ...userMetadata, [META_REQUEST]: tag };
		if (uploadedFileId) metadata[META_FILE] = uploadedFileId;
		const body: IDataObject = { model, input, response_format: responseFormat, metadata };
		if (hint) body.hint = hint;

		const key = userKey || idempotencyKeyFor(base, body);
		const created = await signSpeakRequest<SignTranslation>(
			ctx,
			{ method: 'POST', path: '/sign/translations', body, idempotencyKey: key },
			trace,
		);
		translation = created.body;
		info.idempotencyKey = key;
		info.replayed = header(created.headers, 'idempotent-replayed') === 'true';
	}

	let result = translation as SignTranslation;

	if (wait && !TERMINAL_STATUSES.has(result.status)) {
		const waited = await waitForJob<SignTranslation>(
			ctx,
			`/sign/translations/${encodeURIComponent(result.id)}`,
			seconds(options.timeoutSeconds, 300),
			trace,
		);
		result = waited.resource;
		info.polls = waited.polls;
		info.waitedMs = waited.waitedMs;
		info.timedOut = waited.timedOut;
	}

	const finished = TERMINAL_STATUSES.has(result.status);
	if (uploadedFileId && options.deleteUploadedFile !== false) {
		if (finished) await deleteFileQuietly(ctx, uploadedFileId, trace, info);
		else info.inputFileDeleted = false;
	}

	Object.assign(info, traceInfo(trace));

	if ((result.status === 'failed' || result.status === 'canceled') && options.failOnJobFailure !== false) {
		const { message, description } =
			result.status === 'failed'
				? explainJobFailure('translation', result.id, result.error)
				: { message: `The translation ${result.id} was canceled`, description: '' };
		throw new NodeOperationError(ctx.getNode(), message, { itemIndex: i, description });
	}

	const inputItem = ctx.getInputData()[i];
	let binary: IBinaryKeyData | undefined = inputItem?.binary ? { ...inputItem.binary } : undefined;
	const captions = await captionsBinary(
		ctx,
		result,
		String(options.captionsBinaryProperty || 'captions'),
	);
	if (captions) binary = { ...(binary ?? {}), ...captions };

	const item: INodeExecutionData = {
		json: { ...(result as unknown as IDataObject), requestInfo: info },
		pairedItem: { item: i },
	};
	if (binary) item.binary = binary;
	return [item];
}

export async function getTranslation(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const id = String(ctx.getNodeParameter('translationId', i)).trim();
	const res = await signSpeakRequest<SignTranslation>(ctx, {
		method: 'GET',
		path: `/sign/translations/${encodeURIComponent(id)}`,
	});
	const item: INodeExecutionData = { json: res.body as unknown as IDataObject, pairedItem: { item: i } };
	if (ctx.getNodeParameter('downloadCaptions', i, false)) {
		const binary = await captionsBinary(
			ctx,
			res.body,
			String(ctx.getNodeParameter('captionsBinaryProperty', i, 'captions') || 'captions'),
		);
		if (binary) item.binary = binary;
	}
	return [item];
}

export async function listTranslations(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const returnAll = ctx.getNodeParameter('returnAll', i, false) as boolean;
	const limit = returnAll ? Infinity : Math.max(1, Number(ctx.getNodeParameter('limit', i, 50)));
	const filters = ctx.getNodeParameter('filters', i, {}) as IDataObject;

	const results: SignTranslation[] = [];
	let after: string | undefined;
	for (;;) {
		const qs: IDataObject = { limit: Math.min(100, limit - results.length) };
		if (after) qs.after = after;
		if (filters.status) qs.status = filters.status;
		const res = await signSpeakRequest<ListResponse<SignTranslation>>(ctx, {
			method: 'GET',
			path: '/sign/translations',
			qs,
		});
		const page = res.body?.data ?? [];
		results.push(...page);
		after = res.body?.last_id ?? page[page.length - 1]?.id;
		if (!res.body?.has_more || !after || page.length === 0 || results.length >= limit) break;
	}
	return results
		.slice(0, limit)
		.map((t) => ({ json: t as unknown as IDataObject, pairedItem: { item: i } }));
}

export async function cancelTranslation(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const id = String(ctx.getNodeParameter('translationId', i)).trim();
	const res = await signSpeakRequest<SignTranslation>(ctx, {
		method: 'POST',
		path: `/sign/translations/${encodeURIComponent(id)}/cancel`,
		// Cancelling an already-canceled job returns it again, so a repeat is harmless.
		safeToRepeat: true,
	});
	return [{ json: res.body as unknown as IDataObject, pairedItem: { item: i } }];
}

// ---------------------------------------------------------------------------
// Sign Generation
// ---------------------------------------------------------------------------

async function videoBinary(
	ctx: IExecuteFunctions,
	generation: SignGeneration,
	property: string,
): Promise<IBinaryKeyData | undefined> {
	const output = generation.output;
	if (generation.status !== 'completed' || !output?.url) return undefined;
	const data = await downloadPresigned(ctx, output.url);
	const mime = output.mime_type ?? 'video/mp4';
	const name = `${generation.id}.${extensionFor(mime, 'mp4')}`;
	return { [property]: await ctx.helpers.prepareBinaryData(data, name, mime) };
}

export async function generate(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const text = String(ctx.getNodeParameter('text', i, ''));
	if (!text.trim()) throw new NodeOperationError(ctx.getNode(), 'Text is empty', { itemIndex: i });
	const avatar = String(ctx.getNodeParameter('avatar', i, 'default-female') || '');
	const background = ctx.getNodeParameter('background', i, 'original') as string;
	const wait = ctx.getNodeParameter('waitForCompletion', i, true) as boolean;
	const options = ctx.getNodeParameter('generationOptions', i, {}) as IDataObject;
	const model = String(options.model || 'slg.3.md');

	const body: IDataObject = { model, input: { text } };
	if (avatar) body.avatar = avatar;
	if (background && background !== 'original') body.background = background;
	if (background === 'solid') {
		body.background_color = String(ctx.getNodeParameter('backgroundColor', i, '#FFFFFF')).toUpperCase();
	}
	const metadata = parseMetadata(ctx, options.metadata, i);
	if (Object.keys(metadata).length) body.metadata = metadata;

	const trace = newTrace();
	const info: IDataObject = {};
	const key = options.idempotencyKey
		? String(options.idempotencyKey)
		: idempotencyKeyFor(requestKeyBase(ctx, i, 'generate'), body);
	const created = await signSpeakRequest<SignGeneration>(
		ctx,
		{ method: 'POST', path: '/sign/generations', body, idempotencyKey: key },
		trace,
	);
	info.idempotencyKey = key;
	info.replayed = header(created.headers, 'idempotent-replayed') === 'true';

	let result = created.body;
	if (wait && !TERMINAL_STATUSES.has(result.status)) {
		const waited = await waitForJob<SignGeneration>(
			ctx,
			`/sign/generations/${encodeURIComponent(result.id)}`,
			seconds(options.timeoutSeconds, 300),
			trace,
		);
		result = waited.resource;
		info.polls = waited.polls;
		info.waitedMs = waited.waitedMs;
		info.timedOut = waited.timedOut;
	}
	Object.assign(info, traceInfo(trace));

	if (result.status === 'failed' || result.status === 'canceled') {
		const { message, description } =
			result.status === 'failed'
				? explainJobFailure('generation', result.id, result.error)
				: { message: `The generation ${result.id} was canceled`, description: '' };
		throw new NodeOperationError(ctx.getNode(), message, { itemIndex: i, description });
	}

	const item: INodeExecutionData = {
		json: { ...(result as unknown as IDataObject), requestInfo: info },
		pairedItem: { item: i },
	};
	if (wait && ctx.getNodeParameter('downloadVideo', i, true)) {
		const binary = await videoBinary(
			ctx,
			result,
			String(ctx.getNodeParameter('outputBinaryProperty', i, 'data') || 'data'),
		);
		if (binary) item.binary = binary;
	}
	return [item];
}

export async function getGeneration(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const id = String(ctx.getNodeParameter('generationId', i)).trim();
	const res = await signSpeakRequest<SignGeneration>(ctx, {
		method: 'GET',
		path: `/sign/generations/${encodeURIComponent(id)}`,
	});
	const item: INodeExecutionData = { json: res.body as unknown as IDataObject, pairedItem: { item: i } };
	if (ctx.getNodeParameter('downloadVideo', i, false)) {
		const binary = await videoBinary(
			ctx,
			res.body,
			String(ctx.getNodeParameter('outputBinaryProperty', i, 'data') || 'data'),
		);
		if (binary) item.binary = binary;
	}
	return [item];
}

// ---------------------------------------------------------------------------
// File
// ---------------------------------------------------------------------------

export async function uploadFile(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const property = ctx.getNodeParameter('binaryPropertyName', i, 'data') as string;
	const binary = ctx.helpers.assertBinaryData(i, property);
	const data = await ctx.helpers.getBinaryDataBuffer(i, property);
	const trace = newTrace();
	const info: IDataObject = {};

	let file = await uploadBinary(
		ctx,
		data,
		binary.fileName || 'video',
		binary.mimeType || 'application/octet-stream',
		trace,
	);
	if (ctx.getNodeParameter('waitUntilReady', i, true) && file.status === 'processing') {
		const waited = await waitForFile(
			ctx,
			file.id,
			seconds(ctx.getNodeParameter('fileReadyTimeoutSeconds', i, 120), 120),
			trace,
		);
		file = waited.resource;
		info.polls = waited.polls;
		info.waitedMs = waited.waitedMs;
		info.timedOut = waited.timedOut;
	}
	if (file.status === 'rejected') throw rejectedFileError(ctx, file, i);
	Object.assign(info, traceInfo(trace));
	return [{ json: { ...(file as unknown as IDataObject), requestInfo: info }, pairedItem: { item: i } }];
}

export async function getFile(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const id = String(ctx.getNodeParameter('fileId', i)).trim();
	const res = await signSpeakRequest<SignSpeakFile>(ctx, {
		method: 'GET',
		path: `/files/${encodeURIComponent(id)}`,
	});
	return [{ json: res.body as unknown as IDataObject, pairedItem: { item: i } }];
}

export async function deleteFile(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const id = String(ctx.getNodeParameter('fileId', i)).trim();
	const res = await signSpeakRequest<IDataObject>(ctx, {
		method: 'DELETE',
		path: `/files/${encodeURIComponent(id)}`,
	});
	return [{ json: res.body ?? { id, deleted: true }, pairedItem: { item: i } }];
}

// ---------------------------------------------------------------------------
// Feedback and Usage
// ---------------------------------------------------------------------------

export async function sendFeedback(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const fields = ctx.getNodeParameter('feedbackFields', i, {}) as IDataObject;
	const body: IDataObject = {
		segment_id: String(ctx.getNodeParameter('segmentId', i)).trim(),
		rating: ctx.getNodeParameter('rating', i) as string,
	};
	if (fields.correction) body.correction = String(fields.correction);
	if (fields.comment) body.comment = String(fields.comment);
	const res = await signSpeakRequest<IDataObject>(ctx, {
		method: 'POST',
		path: '/feedback',
		body,
		// No Idempotency-Key on /feedback: a repeat after a 500 could record it twice.
		safeToRepeat: false,
	});
	return [{ json: res.body, pairedItem: { item: i } }];
}

export async function getUsage(ctx: IExecuteFunctions, i: number): Promise<Out> {
	const options = ctx.getNodeParameter('usageOptions', i, {}) as IDataObject;
	const start =
		toUnixSeconds(ctx.getNodeParameter('startTime', i, '')) ??
		Math.floor(clock.now() / 1000) - 30 * 86_400;
	const qs: IDataObject = { start_time: start };
	const end = toUnixSeconds(options.endTime);
	if (end !== undefined) qs.end_time = end;
	if (options.bucket) qs.bucket = options.bucket;
	const groupBy = options.groupBy as string[] | undefined;
	if (Array.isArray(groupBy) && groupBy.length) qs.group_by = groupBy;

	const res = await signSpeakRequest<IDataObject>(ctx, { method: 'GET', path: '/usage', qs });
	return [{ json: res.body, pairedItem: { item: i } }];
}
