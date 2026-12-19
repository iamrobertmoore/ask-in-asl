import type { INode, JsonObject } from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

import { SignSpeakApiError } from './transport';
import type { ApiErrorObject, ErrorInfo } from './types';

export interface Explained {
	message: string;
	description: string;
}

/**
 * Turns a Sign-Speak error into words a workflow builder can act on. Branches
 * on the stable `code`, per the Errors guide; `message` from the API is kept in
 * the description because it can carry specifics (limits, the field at fault).
 */
export function explainError(info: ErrorInfo): Explained {
	const status = info.statusCode;
	const code = info.code ?? '';
	const apiMessage = info.message;
	let message: string;
	let hint: string;

	switch (code) {
		case 'insufficient_credits':
			message = 'Your Sign-Speak account has no credits left';
			hint =
				'Buy credits in the Sign-Speak dashboard. Queued and running jobs hold credit, so the balance can look positive. Nothing new was started by this request.';
			break;
		case 'account_suspended':
			message = 'Your Sign-Speak account is suspended';
			hint = 'No new work starts until it is reactivated. Results, usage and keys can still be read.';
			break;
		case 'quota_exceeded':
			if (info.param === 'key_credits') {
				message = "This Sign-Speak API key's own credit budget is used up";
				hint =
					"The account may still have credits. The account admin can raise this key's credit limit or add an allocation in the dashboard.";
			} else {
				message = 'Your Sign-Speak input-seconds quota is used up';
				hint =
					'The quota is a rolling 30-day window, so retrying soon will not help: it frees up as old usage leaves the window. Check it with Usage > Get.';
			}
			break;
		case 'rate_limited':
			message = 'Sign-Speak is rate limiting these requests';
			hint = `Gave up after ${info.attempts ?? 1} attempt(s), waiting for Retry-After each time${
				info.retryAfterSeconds !== undefined ? ` (last asked for ${info.retryAfterSeconds}s)` : ''
			}. The default limit is 600 requests a minute per account and 30 URL jobs a minute. Send fewer items at once or poll less often.`;
			break;
		case 'file_not_ready':
			message = 'The uploaded file is still processing';
			hint = 'Turn on "Wait for File to Be Ready", or wait a few seconds and run again.';
			break;
		case 'not_cancelable':
			message = 'This job has already finished, so it cannot be canceled';
			hint = 'Only queued or in-progress jobs can be canceled. Fetch it with Get to see the result.';
			break;
		case 'payload_too_large':
			message = 'The media is too large to send this way';
			hint =
				'Send the video as a binary file: the node uploads it through /files, which takes up to 10 GB. URL inputs are capped at 2 GB.';
			break;
		case 'unsupported_media':
			message = 'Sign-Speak could not read this media';
			hint =
				'Send a common video format such as MP4 (H.264) or WebM, at most 4 hours long. Sign-Speak works out the type from the bytes, so the file name and MIME type make no difference.';
			break;
		case 'idempotency_key_reused':
			message = 'This Idempotency-Key was already used for a different request';
			hint =
				'Leave the Idempotency Key option empty so the node derives one per execution, item and request.';
			break;
		case 'missing_api_key':
		case 'invalid_api_key':
			message = 'Sign-Speak rejected the API key';
			hint =
				'Check the Sign-Speak credential. Secret keys start with s8k_sk_. Keys from the older, unversioned Sign-Speak API do not work on /v1.';
			break;
		case 'wrong_key_type':
			message = 'This kind of Sign-Speak key cannot call this endpoint';
			hint =
				'Use a secret key (s8k_sk_). Publishable keys cannot read usage, and admin keys only work on /admin.';
			break;
		case 'not_found':
			message = 'Sign-Speak could not find that resource';
			hint =
				'Check the ID. Each API key only sees the files and jobs it created, so a resource made with a different key also returns 404.';
			break;
		case 'invalid_model':
			message = 'Sign-Speak does not know that model, or it is the wrong kind for this operation';
			hint =
				'Sign translation takes iris.5.glimpse, iris.5.glance, iris.5.view or iris.5.gaze. Sign generation takes an slg model such as slg.3.md.';
			break;
		case 'invalid_avatar':
			message = 'Sign-Speak does not know that avatar';
			hint = 'Pick one from the Avatar list. Solid and transparent backgrounds need a v2 avatar.';
			break;
		case 'overloaded':
			message = 'Sign-Speak has no capacity right now';
			hint = `Retried ${info.attempts ?? 1} time(s) with backoff. Try again in a few minutes.`;
			break;
		case 'internal_error':
			message = 'Sign-Speak had an internal error';
			hint = 'Run again. If it keeps happening, quote the request ID to Sign-Speak support.';
			break;
		case 'network_error':
			message = 'Could not reach Sign-Speak';
			hint = `${apiMessage}. Check the Base URL in the credential and this n8n instance's network access.`;
			break;
		default:
			message = apiMessage || `Sign-Speak returned HTTP ${status ?? 'error'}`;
			hint =
				status === 401
					? 'Check the Sign-Speak credential.'
					: status === 413
						? 'The request body is too large. Send video as a binary file instead.'
						: status === 422
							? 'Sign-Speak could not process this input.'
							: '';
	}

	const details: string[] = [];
	if (hint) details.push(hint);
	if (code !== 'network_error' && apiMessage && apiMessage !== message) {
		details.push(`Sign-Speak said: ${apiMessage}${info.param ? ` (field: ${info.param})` : ''}`);
	}
	const tag = [status ? `HTTP ${status}` : '', code].filter(Boolean).join(' ');
	if (tag) details.push(`[${tag}]`);
	if (info.requestId) details.push(`Request ID: ${info.requestId}`);

	return { message, description: details.join(' ') };
}

/** Failed background jobs carry an error object with their own codes. */
export function explainJobFailure(kind: string, id: string, error: ApiErrorObject | null | undefined): Explained {
	const code = error?.code ?? '';
	const why: Record<string, string> = {
		input_fetch_failed:
			'Sign-Speak could not download the URL. It must be https on port 443, publicly reachable, and must not redirect (share links usually do).',
		unsupported_media: 'The input is not media Sign-Speak accepts, or is longer than 4 hours.',
		processing_failed:
			'The model could not process the input. Check the signer is well lit, centred and fully in frame.',
		internal_error: 'Sign-Speak failed after retrying. Submit it again.',
	};
	const parts = [why[code] ?? '', error?.message ? `Sign-Speak said: ${error.message}` : '', code ? `[${code}]` : ''];
	return {
		message: `The ${kind} ${id} failed`,
		description: parts.filter(Boolean).join(' '),
	};
}

export function toNodeError(node: INode, error: unknown, itemIndex?: number): Error {
	if (error instanceof NodeApiError || error instanceof NodeOperationError) return error;
	if (error instanceof SignSpeakApiError) {
		const { message, description } = explainError(error.info);
		const response: JsonObject = (
			error.info.raw && typeof error.info.raw === 'object' ? error.info.raw : { message: error.info.message }
		) as JsonObject;
		return new NodeApiError(node, response, {
			message,
			description,
			httpCode: error.info.statusCode ? String(error.info.statusCode) : undefined,
			itemIndex,
		});
	}
	return new NodeOperationError(node, error as Error, { itemIndex });
}
