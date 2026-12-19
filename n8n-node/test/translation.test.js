'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runNode } = require('./helpers/run');
const { binaryItem, createServer } = require('./helpers/mock');
const fx = require('./helpers/fixtures');

const VIDEO = Buffer.from('fake-mp4-bytes');

const translateParams = (over = {}) => ({
	resource: 'signTranslation',
	operation: 'translate',
	inputSource: 'binary',
	binaryPropertyName: 'data',
	model: 'iris.5.glance',
	hint: "A customer's question to an online shop",
	responseFormat: 'json',
	waitForCompletion: true,
	options: {},
	...over,
});

/** The happy path for a binary upload, with an echo of the create body. */
function binaryRoutes({ jobs = ['queued', 'in_progress', 'completed'], earlier = [] } = {}) {
	let created;
	return [
		{ method: 'GET', path: '/sign/translations', reply: { status: 200, body: fx.list(earlier) } },
		{ method: 'POST', path: '/files', reply: { status: 201, body: fx.file({ status: 'processing' }) } },
		{
			method: 'GET',
			path: '/files/file_abc123',
			reply: [
				{ status: 200, body: fx.file({ status: 'processing' }) },
				{ status: 200, body: fx.file({ status: 'ready' }) },
			],
		},
		{
			method: 'POST',
			path: '/sign/translations',
			reply: (req) => {
				created = req.body;
				return { status: 202, body: fx.translation({ status: 'queued', metadata: req.body.metadata }) };
			},
		},
		{
			method: 'GET',
			path: '/sign/translations/slrtx_abc123',
			reply: () => {
				const status = jobs.length > 1 ? jobs.shift() : jobs[0];
				return { status: 200, body: fx.translation({ status, metadata: created?.metadata ?? null }) };
			},
		},
		{
			method: 'DELETE',
			path: '/files/file_abc123',
			reply: { status: 200, body: { id: 'file_abc123', object: 'file', deleted: true } },
		},
	];
}

test('binary translate: upload, wait for file, create, poll, delete, in that order', async () => {
	const r = await runNode({
		routes: binaryRoutes(),
		params: translateParams(),
		items: [binaryItem(VIDEO)],
	});
	assert.equal(r.error, undefined);
	assert.deepEqual(r.server.calls(), [
		'GET /sign/translations',
		'POST /files',
		'GET /files/file_abc123',
		'GET /files/file_abc123',
		'POST /sign/translations',
		'GET /sign/translations/slrtx_abc123',
		'GET /sign/translations/slrtx_abc123',
		'GET /sign/translations/slrtx_abc123',
		'DELETE /files/file_abc123',
	]);
	assert.equal(r.json.status, 'completed');
	assert.match(r.json.text, /New York/);
	assert.equal(r.json.requestInfo.uploadedFileId, 'file_abc123');
	assert.equal(r.json.requestInfo.inputFileDeleted, true);
	assert.equal(r.json.requestInfo.polls, 3);
	assert.equal(r.json.requestInfo.timedOut, false);
});

test('multipart upload sends purpose before file, with the bytes and type intact', async () => {
	const r = await runNode({ routes: binaryRoutes(), params: translateParams(), items: [binaryItem(VIDEO)] });
	const upload = r.server.requests.find((q) => q.path === '/files' && q.method === 'POST');
	assert.match(upload.headers['Content-Type'], /^multipart\/form-data; boundary=/);
	assert.deepEqual(
		upload.parts.map((p) => p.name),
		['purpose', 'file'],
	);
	assert.equal(upload.parts[0].value, 'input');
	assert.equal(upload.parts[1].filename, 'question.mp4');
	assert.equal(upload.parts[1].contentType, 'video/mp4');
	assert.ok(upload.parts[1].data.equals(VIDEO));
});

test('create body carries model, input, hint, format and tagging metadata', async () => {
	const r = await runNode({
		routes: binaryRoutes(),
		params: translateParams({ options: { metadata: '{"order_id":"o_123"}' } }),
		items: [binaryItem(VIDEO)],
	});
	const create = r.server.requests.find((q) => q.path === '/sign/translations' && q.method === 'POST');
	assert.equal(create.body.model, 'iris.5.glance');
	assert.deepEqual(create.body.input, { file_id: 'file_abc123' });
	assert.equal(create.body.hint, "A customer's question to an online shop");
	assert.equal(create.body.response_format, 'json');
	assert.equal(create.body.metadata.order_id, 'o_123');
	assert.match(create.body.metadata.n8n_request, /^n8n-[0-9a-f]{24}$/);
	assert.equal(create.body.metadata.n8n_file_id, 'file_abc123');
	assert.equal(create.headers.Authorization, 'Bearer s8k_sk_test_key');
	assert.match(create.headers['Idempotency-Key'], /^n8n-exec-1001-[0-9a-f]{8}-translate-0-[0-9a-f]{12}$/);
});

test('empty hint is left out of the body', async () => {
	const r = await runNode({ routes: binaryRoutes(), params: translateParams({ hint: '  ' }), items: [binaryItem(VIDEO)] });
	const create = r.server.requests.find((q) => q.path === '/sign/translations' && q.method === 'POST');
	assert.equal('hint' in create.body, false);
});

test('wait loop backs off 2 s, 3 s, 4.5 s ... capped at 15 s, and stops at the timeout', async () => {
	const r = await runNode({
		routes: [
			{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: fx.translation() } },
			{
				method: 'GET',
				path: '/sign/translations/slrtx_abc123',
				reply: { status: 200, body: fx.translation({ status: 'in_progress' }) },
			},
		],
		params: translateParams({
			inputSource: 'url',
			videoUrl: 'https://cdn.example.com/q.mp4',
			options: { timeoutSeconds: 60 },
		}),
	});
	assert.equal(r.error, undefined);
	assert.deepEqual(r.sleeps, [2000, 3000, 4500, 6750, 10125, 15000, 15000, 3625]);
	assert.equal(r.json.status, 'in_progress');
	assert.equal(r.json.requestInfo.timedOut, true);
	assert.equal(r.json.requestInfo.polls, 9);
});

test('file wait backs off from 1 s, capped at 5 s', async () => {
	const routes = binaryRoutes();
	routes[2] = {
		method: 'GET',
		path: '/files/file_abc123',
		reply: [
			...Array(5).fill({ status: 200, body: fx.file({ status: 'processing' }) }),
			{ status: 200, body: fx.file({ status: 'ready' }) },
		],
	};
	const r = await runNode({ routes, params: translateParams(), items: [binaryItem(VIDEO)] });
	assert.equal(r.error, undefined);
	assert.deepEqual(r.sleeps.slice(0, 5), [1000, 1500, 2250, 3375, 5000]);
});

test('a file still processing at the file timeout stops with a clear error', async () => {
	const routes = binaryRoutes();
	routes[2] = { method: 'GET', path: '/files/file_abc123', reply: { status: 200, body: fx.file() } };
	const r = await runNode({
		routes,
		params: translateParams({ options: { fileReadyTimeoutSeconds: 5 } }),
		items: [binaryItem(VIDEO)],
	});
	assert.match(r.error.message, /still processing/);
	assert.equal(r.server.calls().includes('POST /sign/translations'), false);
});

test('a rejected file stops before any translation is created', async () => {
	const routes = binaryRoutes();
	routes[2] = {
		method: 'GET',
		path: '/files/file_abc123',
		reply: {
			status: 200,
			body: fx.file({
				status: 'rejected',
				error: { type: 'invalid_request_error', code: 'unsupported_media', message: 'Not a video.', param: null },
			}),
		},
	};
	const r = await runNode({ routes, params: translateParams(), items: [binaryItem(VIDEO)] });
	assert.match(r.error.message, /rejected the uploaded file/);
	assert.match(r.error.description, /Not a video/);
	assert.equal(r.server.calls().includes('POST /sign/translations'), false);
});

test('URL input sends input.url and uploads nothing', async () => {
	const r = await runNode({
		routes: [
			{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: fx.translation({ status: 'completed' }) } },
		],
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4' }),
	});
	assert.equal(r.error, undefined);
	assert.deepEqual(r.server.calls(), ['POST /sign/translations']);
	assert.deepEqual(r.server.requests[0].body.input, { url: 'https://cdn.example.com/q.mp4' });
	assert.equal(r.json.requestInfo.polls, undefined, 'already terminal, so no polling');
});

test('a non-https URL is refused before any request', async () => {
	const r = await runNode({
		params: translateParams({ inputSource: 'url', videoUrl: 'http://cdn.example.com/q.mp4' }),
	});
	assert.match(r.error.message, /https/);
	assert.equal(r.server.requests.length, 0);
});

test('uploaded file ID input sends input.file_id and deletes nothing', async () => {
	const r = await runNode({
		routes: [
			{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: fx.translation({ status: 'completed' }) } },
		],
		params: translateParams({ inputSource: 'fileId', fileId: 'file_xyz' }),
	});
	assert.deepEqual(r.server.requests[0].body.input, { file_id: 'file_xyz' });
	assert.equal(r.json.requestInfo.inputFileDeleted, undefined);
});

test('with wait off, the queued job is output at once and the upload is kept', async () => {
	const r = await runNode({
		routes: binaryRoutes(),
		params: translateParams({ waitForCompletion: false }),
		items: [binaryItem(VIDEO)],
	});
	assert.equal(r.json.status, 'queued');
	assert.equal(r.server.calls().includes('GET /sign/translations/slrtx_abc123'), false);
	assert.equal(r.server.calls().includes('DELETE /files/file_abc123'), false);
	assert.equal(r.json.requestInfo.inputFileDeleted, false);
});

test('Delete Uploaded Video off keeps the file', async () => {
	const r = await runNode({
		routes: binaryRoutes(),
		params: translateParams({ options: { deleteUploadedFile: false } }),
		items: [binaryItem(VIDEO)],
	});
	assert.equal(r.server.calls().includes('DELETE /files/file_abc123'), false);
});

test('a failed delete does not fail the translation', async () => {
	const routes = binaryRoutes();
	routes[5] = { method: 'DELETE', path: '/files/file_abc123', reply: fx.apiError(404, 'not_found') };
	const r = await runNode({ routes, params: translateParams(), items: [binaryItem(VIDEO)] });
	assert.equal(r.error, undefined);
	assert.equal(r.json.status, 'completed');
	assert.equal(r.json.requestInfo.inputFileDeleted, false);
});

test('the input video stays on the output item, for attaching to an email', async () => {
	const r = await runNode({ routes: binaryRoutes(), params: translateParams(), items: [binaryItem(VIDEO)] });
	assert.equal(r.output[0].binary.data.fileName, 'question.mp4');
});

test('a failed translation throws with the job error explained', async () => {
	const failed = fx.translation({
		status: 'failed',
		text: null,
		error: { type: 'invalid_request_error', code: 'input_fetch_failed', message: 'HTTP 302 from origin.', param: null },
	});
	const r = await runNode({
		routes: [{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: failed } }],
		params: translateParams({ inputSource: 'url', videoUrl: 'https://dropbox.example/s/q.mp4' }),
	});
	assert.match(r.error.message, /slrtx_abc123 failed/);
	assert.match(r.error.description, /must not redirect/);
	assert.match(r.error.description, /input_fetch_failed/);
});

test('Fail on Failed Translation off outputs the failed job instead', async () => {
	const failed = fx.translation({
		status: 'failed',
		error: { type: 'api_error', code: 'processing_failed', message: 'x', param: null },
	});
	const r = await runNode({
		routes: [{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: failed } }],
		params: translateParams({
			inputSource: 'url',
			videoUrl: 'https://cdn.example.com/q.mp4',
			options: { failOnJobFailure: false },
		}),
	});
	assert.equal(r.error, undefined);
	assert.equal(r.json.status, 'failed');
});

test('SRT format downloads the caption file into a binary field, without the API key', async () => {
	const url = 'https://storage.sign-speak.example/cap/slrtx_abc123.srt?sig=1';
	const done = fx.translation({
		status: 'completed',
		caption_file: { file_id: 'file_cap', url, expires_at: fx.T0 + 3600, mime_type: 'application/x-subrip' },
	});
	const r = await runNode({
		routes: [{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: done } }],
		downloads: { [url]: Buffer.from('1\n00:00:00,000 --> 00:00:02,100\nHi\n') },
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4', responseFormat: 'srt' }),
	});
	assert.equal(r.error, undefined);
	assert.equal(r.server.requests[0].body.response_format, 'srt');
	const cap = r.output[0].binary.captions;
	assert.equal(cap.fileName, 'slrtx_abc123.srt');
	assert.equal(cap.mimeType, 'application/x-subrip');
	const download = r.server.requests.find((q) => q.url === url);
	assert.equal(download.authenticated, false);
	assert.equal(download.headers.Authorization, undefined);
	assert.equal(download.encoding, 'arraybuffer');
});

test('invalid metadata JSON is refused before any request', async () => {
	const r = await runNode({
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4', options: { metadata: '{bad' } }),
	});
	assert.match(r.error.message, /Metadata is not valid JSON/);
	assert.equal(r.server.requests.length, 0);
});

// ---- Idempotency ----------------------------------------------------------

async function keyFor(over = {}, ctx = {}) {
	const r = await runNode({
		routes: [{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: fx.translation({ status: 'completed' }) } }],
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4', ...over }),
		...ctx,
	});
	return r.server.requests[0].headers['Idempotency-Key'];
}

test('idempotency key is stable for the same execution, node, item and body', async () => {
	assert.equal(await keyFor(), await keyFor());
});

test('idempotency key changes with the execution, the item or the body', async () => {
	const base = await keyFor();
	assert.notEqual(await keyFor({}, { executionId: 'exec-2002' }), base);
	assert.notEqual(await keyFor({ hint: 'a different hint' }), base);
	const twoItems = await runNode({
		routes: [{ method: 'POST', path: '/sign/translations', reply: { status: 202, body: fx.translation({ status: 'completed' }) } }],
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4' }),
		items: [{ json: {} }, { json: {} }],
	});
	const [k0, k1] = twoItems.server.requests.map((q) => q.headers['Idempotency-Key']);
	assert.notEqual(k0, k1);
	assert.match(k1, /-translate-1-/);
});

test('a user-supplied idempotency key is sent as is', async () => {
	assert.equal(await keyFor({ options: { idempotencyKey: 'order-o_123-question' } }), 'order-o_123-question');
});

test('a create retried after a 503 reuses the same Idempotency-Key', async () => {
	const r = await runNode({
		routes: [
			{
				method: 'POST',
				path: '/sign/translations',
				reply: [
					{ ...fx.apiError(503, 'overloaded'), headers: { 'retry-after': '2' } },
					{ status: 202, body: fx.translation({ status: 'completed' }) },
				],
			},
		],
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4' }),
	});
	assert.equal(r.error, undefined);
	const keys = r.server.requests.map((q) => q.headers['Idempotency-Key']);
	assert.equal(keys.length, 2);
	assert.equal(keys[0], keys[1]);
	assert.deepEqual(r.sleeps, [2000]);
	assert.equal(r.json.requestInfo.retried, true);
});

test('replayed jobs are flagged from the Idempotent-Replayed header', async () => {
	const r = await runNode({
		routes: [
			{
				method: 'POST',
				path: '/sign/translations',
				reply: { status: 202, headers: { 'idempotent-replayed': 'true' }, body: fx.translation({ status: 'completed' }) },
			},
		],
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4' }),
	});
	assert.equal(r.json.requestInfo.replayed, true);
});

test('n8n Retry On Fail with a binary input reuses the first job: no second upload or charge', async () => {
	// First try: the job is created, then polling dies with 500s.
	const first = binaryRoutes();
	first[4] = { method: 'GET', path: '/sign/translations/slrtx_abc123', reply: fx.apiError(500, 'internal_error') };
	const r1 = await runNode({ routes: first, params: translateParams(), items: [binaryItem(VIDEO)] });
	assert.ok(r1.error, 'first try fails');
	const createdBody = r1.server.requests.find((q) => q.path === '/sign/translations' && q.method === 'POST').body;

	// Retry of the same execution: the list shows the job the first try made.
	const earlier = fx.translation({ status: 'in_progress', metadata: createdBody.metadata });
	const r2 = await runNode({
		routes: binaryRoutes({ earlier: [earlier], jobs: ['completed'] }),
		params: translateParams(),
		items: [binaryItem(VIDEO)],
	});
	assert.equal(r2.error, undefined);
	assert.deepEqual(r2.server.calls(), [
		'GET /sign/translations',
		'GET /sign/translations/slrtx_abc123',
		'DELETE /files/file_abc123',
	]);
	assert.equal(r2.json.requestInfo.reusedEarlierJob, true);
	assert.equal(r2.json.status, 'completed');
});

test('a different execution with the same video does not reuse the earlier job', async () => {
	const r1 = await runNode({ routes: binaryRoutes(), params: translateParams(), items: [binaryItem(VIDEO)] });
	const meta = r1.server.requests.find((q) => q.path === '/sign/translations' && q.method === 'POST').body.metadata;
	const r2 = await runNode({
		routes: binaryRoutes({ earlier: [fx.translation({ status: 'completed', metadata: meta })] }),
		params: translateParams(),
		items: [binaryItem(VIDEO)],
		executionId: 'exec-2002',
	});
	assert.ok(r2.server.calls().includes('POST /files'));
	assert.ok(r2.server.calls().includes('POST /sign/translations'));
});

test('an earlier failed job is not reused', async () => {
	const r1 = await runNode({ routes: binaryRoutes(), params: translateParams(), items: [binaryItem(VIDEO)] });
	const meta = r1.server.requests.find((q) => q.path === '/sign/translations' && q.method === 'POST').body.metadata;
	const r2 = await runNode({
		routes: binaryRoutes({
			earlier: [
				fx.translation({
					status: 'failed',
					metadata: meta,
					error: { type: 'api_error', code: 'internal_error', message: 'x', param: null },
				}),
			],
		}),
		params: translateParams(),
		items: [binaryItem(VIDEO)],
	});
	assert.ok(r2.server.calls().includes('POST /files'));
});

// ---- Get, List, Cancel ----------------------------------------------------

test('get fetches one translation, and can download its captions', async () => {
	const url = 'https://storage.sign-speak.example/cap/slrtx_abc123.vtt?sig=1';
	const r = await runNode({
		routes: [
			{
				method: 'GET',
				path: '/sign/translations/slrtx_abc123',
				reply: {
					status: 200,
					body: fx.translation({
						status: 'completed',
						caption_file: { file_id: 'file_cap', url, expires_at: fx.T0 + 60, mime_type: 'text/vtt' },
					}),
				},
			},
		],
		downloads: { [url]: Buffer.from('WEBVTT\n') },
		params: { resource: 'signTranslation', operation: 'get', translationId: 'slrtx_abc123', downloadCaptions: true },
	});
	assert.equal(r.json.id, 'slrtx_abc123');
	assert.equal(r.output[0].binary.captions.fileName, 'slrtx_abc123.vtt');
});

test('list with Return All follows after=last_id until has_more is false', async () => {
	const p1 = [fx.translation({ id: 'slrtx_3' }), fx.translation({ id: 'slrtx_2' })];
	const p2 = [fx.translation({ id: 'slrtx_1' })];
	const r = await runNode({
		routes: [
			{
				method: 'GET',
				path: '/sign/translations',
				reply: (req) => ({ status: 200, body: req.qs.after ? fx.list(p2, false) : fx.list(p1, true) }),
			},
		],
		params: { resource: 'signTranslation', operation: 'list', returnAll: true, filters: { status: 'completed' } },
	});
	assert.deepEqual(
		r.output.map((o) => o.json.id),
		['slrtx_3', 'slrtx_2', 'slrtx_1'],
	);
	assert.deepEqual(r.server.requests[0].qs, { limit: 100, status: 'completed' });
	assert.deepEqual(r.server.requests[1].qs, { limit: 100, after: 'slrtx_2', status: 'completed' });
});

test('list with a limit asks for no more than it needs', async () => {
	const r = await runNode({
		routes: [
			{
				method: 'GET',
				path: '/sign/translations',
				reply: { status: 200, body: fx.list([fx.translation({ id: 'a' }), fx.translation({ id: 'b' })], true) },
			},
		],
		params: { resource: 'signTranslation', operation: 'list', returnAll: false, limit: 2 },
	});
	assert.equal(r.server.requests.length, 1);
	assert.equal(r.server.requests[0].qs.limit, 2);
	assert.equal(r.output.length, 2);
});

test('cancel posts to /cancel', async () => {
	const r = await runNode({
		routes: [
			{
				method: 'POST',
				path: '/sign/translations/slrtx_abc123/cancel',
				reply: { status: 200, body: fx.translation({ status: 'canceled' }) },
			},
		],
		params: { resource: 'signTranslation', operation: 'cancel', translationId: 'slrtx_abc123' },
	});
	assert.equal(r.json.status, 'canceled');
});

test('continueOnFail turns an error into an item with the Sign-Speak code', async () => {
	const r = await runNode({
		routes: [{ method: 'POST', path: '/sign/translations', reply: fx.apiError(402, 'insufficient_credits', 'No credits.') }],
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4' }),
		continueOnFail: true,
	});
	assert.equal(r.error, undefined);
	assert.match(r.json.error, /no credits left/);
	assert.equal(r.json.signSpeak.code, 'insufficient_credits');
	assert.equal(r.json.signSpeak.requestId, 'req_err123');
	assert.ok(r.output[0].error);
});

test('items are handled independently: one failure does not stop the next with continueOnFail', async () => {
	const server = createServer([
		{
			method: 'POST',
			path: '/sign/translations',
			reply: [fx.apiError(422, 'unsupported_media'), { status: 202, body: fx.translation({ status: 'completed' }) }],
		},
	]);
	const r = await runNode({
		server,
		params: translateParams({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4' }),
		items: [{ json: {} }, { json: {} }],
		continueOnFail: true,
	});
	assert.equal(r.output.length, 2);
	assert.ok(r.output[0].json.error);
	assert.equal(r.output[1].json.status, 'completed');
	assert.deepEqual(r.output.map((o) => o.pairedItem.item), [0, 1]);
});
