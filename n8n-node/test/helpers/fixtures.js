'use strict';
/**
 * Response bodies shaped like the published spec. The conformance test
 * validates every one the mocks send, so these cannot drift into fiction.
 */

const T0 = 1_766_145_600; // 2026-12-19 12:00:00 UTC, matches START_MS in mock.js

function translation(over = {}) {
	const status = over.status ?? 'queued';
	const done = status === 'completed';
	return {
		id: 'slrtx_abc123',
		object: 'sign.translation',
		model: 'iris.5.glance-2026-11-01',
		status,
		created_at: T0,
		started_at: status === 'queued' ? null : T0 + 2,
		completed_at: ['completed', 'failed', 'canceled'].includes(status) ? T0 + 20 : null,
		error: null,
		metadata: null,
		sign_language: 'ase',
		language: 'en',
		text: done ? 'Hi, do you ship to New York? I ordered a blue jacket last week.' : null,
		confidence: done ? 0.91 : null,
		segments: done
			? [
					{ id: 'seg_1', start: 0, end: 2.1, text: 'Hi, do you ship to New York?' },
					{ id: 'seg_2', start: 2.1, end: 5.05, text: 'I ordered a blue jacket last week.' },
				]
			: [],
		caption_file: null,
		usage: done ? { input_seconds: 5.05 } : null,
		...over,
	};
}

function file(over = {}) {
	const status = over.status ?? 'processing';
	return {
		id: 'file_abc123',
		object: 'file',
		bytes: 11,
		status,
		purpose: 'input',
		mime_type: status === 'ready' ? 'video/mp4' : null,
		duration_sec: status === 'ready' ? 5.05 : null,
		error: null,
		created_at: T0,
		expires_at: null,
		...over,
	};
}

function generation(over = {}) {
	const status = over.status ?? 'queued';
	const done = status === 'completed';
	return {
		id: 'slggen_abc123',
		object: 'sign.generation',
		model: 'slg.3.md-2026-10-01',
		status,
		created_at: T0,
		started_at: status === 'queued' ? null : T0 + 1,
		completed_at: ['completed', 'failed', 'canceled'].includes(status) ? T0 + 6 : null,
		error: null,
		metadata: null,
		avatar: 'default-female',
		size: '720p',
		background: 'original',
		background_color: null,
		output: done
			? {
					file_id: 'file_out123',
					url: 'https://storage.sign-speak.example/out/slggen_abc123.mp4?sig=abc',
					expires_at: T0 + 3600,
					mime_type: 'video/mp4',
					duration_sec: 3.2,
				}
			: null,
		segments: done ? [{ id: 'seg_g1', start: 0, end: 3.2, text: 'Your order shipped today.' }] : [],
		usage: done ? { input_seconds: 3.2 } : null,
		...over,
	};
}

function list(data, has_more = false) {
	return {
		object: 'list',
		data,
		first_id: data[0]?.id ?? null,
		last_id: data[data.length - 1]?.id ?? null,
		has_more,
	};
}

const ERROR_TYPES = {
	400: 'invalid_request_error',
	401: 'authentication_error',
	402: 'permission_error',
	403: 'permission_error',
	404: 'not_found_error',
	409: 'invalid_request_error',
	413: 'invalid_request_error',
	422: 'invalid_request_error',
	429: 'rate_limit_error',
	500: 'api_error',
	503: 'overloaded_error',
};

function apiError(status, code, message = code, param = null) {
	return {
		status,
		headers: { 'request-id': 'req_err123' },
		body: { error: { type: ERROR_TYPES[status], code, message, param }, request_id: 'req_err123' },
	};
}

module.exports = { T0, translation, file, generation, list, apiError };
