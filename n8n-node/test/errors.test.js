'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { NodeApiError } = require('n8n-workflow');

const { runNode } = require('./helpers/run');
const fx = require('./helpers/fixtures');
const { explainError } = require('../dist/nodes/SignSpeak/errors.js');
const { normaliseError, parseRetryAfter, buildMultipart } = require('../dist/nodes/SignSpeak/transport.js');
const { parseMultipart } = require('./helpers/mock');

const urlTranslate = {
	resource: 'signTranslation',
	operation: 'translate',
	inputSource: 'url',
	videoUrl: 'https://cdn.example.com/q.mp4',
	model: 'iris.5.glance',
	responseFormat: 'json',
	waitForCompletion: true,
	options: {},
};

async function createFails(reply) {
	return await runNode({
		routes: [{ method: 'POST', path: '/sign/translations', reply }],
		params: urlTranslate,
	});
}

test('402 insufficient_credits: clear NodeApiError, HTTP code, request ID, no retry', async () => {
	const r = await createFails(fx.apiError(402, 'insufficient_credits', 'No credits left on this account.'));
	assert.ok(r.error instanceof NodeApiError);
	assert.equal(r.error.message, 'Your Sign-Speak account has no credits left');
	assert.equal(r.error.httpCode, '402');
	assert.match(r.error.description, /Buy credits/);
	assert.match(r.error.description, /Request ID: req_err123/);
	assert.match(r.error.description, /\[HTTP 402 insufficient_credits\]/);
	assert.equal(r.server.requests.length, 1);
});

test('402 account_suspended', async () => {
	const r = await createFails(fx.apiError(402, 'account_suspended', 'Suspended for non-payment.'));
	assert.equal(r.error.message, 'Your Sign-Speak account is suspended');
	assert.match(r.error.description, /non-payment/);
});

test('429 rate_limited honours Retry-After, then succeeds', async () => {
	const r = await createFails([
		{ ...fx.apiError(429, 'rate_limited'), headers: { 'retry-after': '7' } },
		{ ...fx.apiError(429, 'rate_limited'), headers: { 'Retry-After': '3' } },
		{ status: 202, body: fx.translation({ status: 'completed' }) },
	]);
	assert.equal(r.error, undefined);
	assert.deepEqual(r.sleeps, [7000, 3000]);
	assert.equal(r.server.requests.length, 3);
});

test('429 rate_limited that never clears gives up after 4 attempts with a clear message', async () => {
	const r = await createFails({ ...fx.apiError(429, 'rate_limited'), headers: { 'retry-after': '5' } });
	assert.equal(r.server.requests.length, 4);
	assert.deepEqual(r.sleeps, [5000, 5000, 5000]);
	assert.equal(r.error.message, 'Sign-Speak is rate limiting these requests');
	assert.match(r.error.description, /after 4 attempt/);
	assert.match(r.error.description, /asked for 5s/);
});

test('429 without Retry-After backs off exponentially', async () => {
	const r = await createFails([fx.apiError(429, 'rate_limited'), fx.apiError(429, 'rate_limited'), { status: 202, body: fx.translation({ status: 'completed' }) }]);
	assert.equal(r.error, undefined);
	assert.deepEqual(r.sleeps, [1000, 2000]);
});

test('a Retry-After longer than 60 s is reported, not waited out', async () => {
	const r = await createFails({ ...fx.apiError(429, 'rate_limited'), headers: { 'retry-after': '600' } });
	assert.equal(r.server.requests.length, 1);
	assert.deepEqual(r.sleeps, []);
	assert.match(r.error.description, /600s/);
});

test('429 quota_exceeded is not retried and says why', async () => {
	const r = await createFails(fx.apiError(429, 'quota_exceeded', 'Input-seconds quota used up.'));
	assert.equal(r.server.requests.length, 1);
	assert.equal(r.error.message, 'Your Sign-Speak input-seconds quota is used up');
	assert.match(r.error.description, /rolling 30-day/);
});

test('429 quota_exceeded on key_credits names the key budget', async () => {
	const r = await createFails(fx.apiError(429, 'quota_exceeded', 'Key budget used.', 'key_credits'));
	assert.match(r.error.message, /API key's own credit budget/);
	assert.match(r.error.description, /field: key_credits/);
});

test('409 file_not_ready', async () => {
	const r = await createFails(fx.apiError(409, 'file_not_ready', 'File is processing.'));
	assert.equal(r.error.message, 'The uploaded file is still processing');
	assert.equal(r.server.requests.length, 1);
});

test('413 payload_too_large', async () => {
	const r = await createFails(fx.apiError(413, 'payload_too_large', 'Inline data is over 100 MB.'));
	assert.equal(r.error.message, 'The media is too large to send this way');
	assert.match(r.error.description, /10 GB/);
	assert.match(r.error.description, /100 MB/);
});

test('422 unsupported_media', async () => {
	const r = await createFails(fx.apiError(422, 'unsupported_media', 'Not a video.'));
	assert.equal(r.error.message, 'Sign-Speak could not read this media');
	assert.match(r.error.description, /MP4/);
});

test('422 idempotency_key_reused', async () => {
	const r = await createFails(fx.apiError(422, 'idempotency_key_reused'));
	assert.match(r.error.message, /Idempotency-Key was already used/);
});

test('401 invalid_api_key', async () => {
	const r = await createFails(fx.apiError(401, 'invalid_api_key', 'Unknown key.'));
	assert.equal(r.error.message, 'Sign-Speak rejected the API key');
	assert.match(r.error.description, /s8k_sk_/);
});

test('409 not_cancelable on cancel', async () => {
	const r = await runNode({
		routes: [{ method: 'POST', path: '/sign/translations/slrtx_abc123/cancel', reply: fx.apiError(409, 'not_cancelable') }],
		params: { resource: 'signTranslation', operation: 'cancel', translationId: 'slrtx_abc123' },
	});
	assert.match(r.error.message, /already finished/);
});

test('404 explains that each key sees only its own jobs', async () => {
	const r = await runNode({
		routes: [{ method: 'GET', path: '/sign/translations/slrtx_nope', reply: fx.apiError(404, 'not_found') }],
		params: { resource: 'signTranslation', operation: 'get', translationId: 'slrtx_nope' },
	});
	assert.match(r.error.description, /different key/);
});

test('500 on a GET is retried', async () => {
	const r = await runNode({
		routes: [
			{
				method: 'GET',
				path: '/files/file_abc123',
				reply: [fx.apiError(500, 'internal_error'), { status: 200, body: fx.file({ status: 'ready' }) }],
			},
		],
		params: { resource: 'file', operation: 'get', fileId: 'file_abc123' },
	});
	assert.equal(r.error, undefined);
	assert.equal(r.server.requests.length, 2);
});

test('500 on POST /feedback is not retried: it has no idempotency key', async () => {
	const r = await runNode({
		routes: [{ method: 'POST', path: '/feedback', reply: fx.apiError(500, 'internal_error') }],
		params: { resource: 'feedback', operation: 'send', segmentId: 'seg_1', rating: 'bad', feedbackFields: {} },
	});
	assert.equal(r.server.requests.length, 1);
	assert.equal(r.error.message, 'Sign-Speak had an internal error');
});

test('a network error on a GET is retried, then reported plainly', async () => {
	const boom = Object.assign(new Error('getaddrinfo ENOTFOUND api.sign-speak.com'), { code: 'ENOTFOUND' });
	const r = await runNode({
		routes: [{ method: 'GET', path: '/files/file_abc123', reply: boom }],
		params: { resource: 'file', operation: 'get', fileId: 'file_abc123' },
	});
	assert.equal(r.server.requests.length, 4);
	assert.equal(r.error.message, 'Could not reach Sign-Speak');
	assert.match(r.error.description, /ENOTFOUND/);
});

test('a network error on an upload is not retried, so no orphan copy is left', async () => {
	const r = await runNode({
		routes: [{ method: 'POST', path: '/files', reply: new Error('socket hang up') }],
		params: { resource: 'file', operation: 'upload', binaryPropertyName: 'data', waitUntilReady: true },
		items: [require('./helpers/mock').binaryItem(Buffer.from('x'))],
	});
	assert.equal(r.server.requests.length, 1);
	assert.ok(r.error);
});

// ---- Pure helpers -------------------------------------------------------

test('normaliseError reads the envelope and the request-id header', () => {
	const info = normaliseError(
		400,
		{ error: { type: 'invalid_request_error', code: 'invalid_parameter', message: '`limit` must be 1 to 100.', param: 'limit' } },
		{ 'request-id': 'req_hdr' },
	);
	assert.equal(info.code, 'invalid_parameter');
	assert.equal(info.param, 'limit');
	assert.equal(info.requestId, 'req_hdr');
	const explained = explainError(info);
	assert.equal(explained.message, '`limit` must be 1 to 100.');
	assert.match(explained.description, /\[HTTP 400 invalid_parameter\]/);
});

test('normaliseError copes with a non-JSON body', () => {
	const info = normaliseError(502, '<html>Bad Gateway</html>');
	assert.match(info.message, /Bad Gateway/);
	assert.equal(normaliseError(500, undefined).message, 'HTTP 500');
});

test('parseRetryAfter takes seconds or an HTTP date', () => {
	assert.equal(parseRetryAfter('12'), 12000);
	assert.equal(parseRetryAfter(undefined), undefined);
	assert.equal(parseRetryAfter('soon'), undefined);
	const inTen = new Date(Date.now() + 10_000).toUTCString();
	const ms = parseRetryAfter(inTen);
	assert.ok(ms > 8000 && ms <= 10_000, `got ${ms}`);
});

test('buildMultipart keeps part order and escapes quotes in file names', () => {
	const { body, contentType } = buildMultipart(
		[
			{ field: 'purpose', text: 'input' },
			{ field: 'file', filename: 'my "clip".mp4', contentType: 'video/mp4', data: Buffer.from([0, 1, 2, 255]) },
		],
		'BOUNDARY',
	);
	assert.equal(contentType, 'multipart/form-data; boundary=BOUNDARY');
	const text = body.toString('latin1');
	assert.ok(text.indexOf('name="purpose"') < text.indexOf('name="file"'));
	assert.ok(text.endsWith('--BOUNDARY--\r\n'));
	const parts = parseMultipart(body, contentType);
	assert.equal(parts[1].filename, 'my %22clip%22.mp4');
	assert.deepEqual([...parts[1].data], [0, 1, 2, 255]);
});
