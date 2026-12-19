'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runNode } = require('./helpers/run');
const { binaryItem, createServer, createExecuteContext, START_MS } = require('./helpers/mock');
const fx = require('./helpers/fixtures');
const { SignSpeak } = require('../dist/nodes/SignSpeak/SignSpeak.node.js');
const { toUnixSeconds } = require('../dist/nodes/SignSpeak/operations.js');

const VIDEO_URL = 'https://storage.sign-speak.example/out/slggen_abc123.mp4?sig=abc';

const generateParams = (over = {}) => ({
	resource: 'signGeneration',
	operation: 'generate',
	text: 'Thanks for your question. Your order shipped today.',
	avatar: 'default-female',
	background: 'original',
	waitForCompletion: true,
	downloadVideo: true,
	outputBinaryProperty: 'data',
	generationOptions: {},
	...over,
});

function generationRoutes() {
	return [
		{ method: 'POST', path: '/sign/generations', reply: { status: 202, body: fx.generation() } },
		{
			method: 'GET',
			path: '/sign/generations/slggen_abc123',
			reply: [
				{ status: 200, body: fx.generation({ status: 'in_progress' }) },
				{ status: 200, body: fx.generation({ status: 'completed' }) },
			],
		},
	];
}

// ---- Sign Generation ------------------------------------------------------

test('generate: create, poll, then download the video into binary', async () => {
	const r = await runNode({
		routes: generationRoutes(),
		downloads: { [VIDEO_URL]: Buffer.from('mp4-out') },
		params: generateParams(),
	});
	assert.equal(r.error, undefined);
	const create = r.server.requests[0];
	assert.deepEqual(create.body, {
		model: 'slg.3.md',
		input: { text: 'Thanks for your question. Your order shipped today.' },
		avatar: 'default-female',
	});
	assert.match(create.headers['Idempotency-Key'], /^n8n-exec-1001-[0-9a-f]{8}-generate-0-[0-9a-f]{12}$/);
	assert.equal(r.json.status, 'completed');
	assert.equal(r.json.requestInfo.polls, 2);
	const video = r.output[0].binary.data;
	assert.equal(video.fileName, 'slggen_abc123.mp4');
	assert.equal(video.mimeType, 'video/mp4');
	assert.equal(Buffer.from(video.data, 'base64').toString(), 'mp4-out');
	const download = r.server.requests.find((q) => q.url === VIDEO_URL);
	assert.equal(download.headers.Authorization, undefined, 'the API key never goes to the storage host');
});

test('generate with a solid background sends background_color', async () => {
	const r = await runNode({
		routes: generationRoutes(),
		downloads: { [VIDEO_URL]: Buffer.from('x') },
		params: generateParams({ avatar: 'v2-subject-1', background: 'solid', backgroundColor: '#1f4fd8' }),
	});
	assert.equal(r.server.requests[0].body.background, 'solid');
	assert.equal(r.server.requests[0].body.background_color, '#1F4FD8');
});

test('generate without waiting outputs the queued job and downloads nothing', async () => {
	const r = await runNode({ routes: generationRoutes(), params: generateParams({ waitForCompletion: false }) });
	assert.equal(r.json.status, 'queued');
	assert.equal(r.server.requests.length, 1);
	assert.equal(r.output[0].binary, undefined);
});

test('generate refuses empty text before any request', async () => {
	const r = await runNode({ params: generateParams({ text: '   ' }) });
	assert.match(r.error.message, /Text is empty/);
	assert.equal(r.server.requests.length, 0);
});

test('a failed generation throws', async () => {
	const r = await runNode({
		routes: [
			{
				method: 'POST',
				path: '/sign/generations',
				reply: {
					status: 202,
					body: fx.generation({
						status: 'failed',
						error: { type: 'api_error', code: 'processing_failed', message: 'x', param: null },
					}),
				},
			},
		],
		params: generateParams(),
	});
	assert.match(r.error.message, /generation slggen_abc123 failed/);
});

test('get generation can download a finished video', async () => {
	const r = await runNode({
		routes: [{ method: 'GET', path: '/sign/generations/slggen_abc123', reply: { status: 200, body: fx.generation({ status: 'completed' }) } }],
		downloads: { [VIDEO_URL]: Buffer.from('x') },
		params: { resource: 'signGeneration', operation: 'get', generationId: 'slggen_abc123', downloadVideo: true },
	});
	assert.equal(r.json.id, 'slggen_abc123');
	assert.ok(r.output[0].binary.data);
});

test('avatar list loads from GET /avatars', async () => {
	const server = createServer([
		{
			method: 'GET',
			path: '/avatars',
			reply: {
				status: 200,
				body: fx.list([
					{ id: 'default-female', object: 'avatar', name: 'Default female' },
					{ id: 'v2-subject-1', object: 'avatar', name: 'Subject 1' },
				]),
			},
		},
	]);
	const ctx = createExecuteContext({ server });
	const options = await new SignSpeak().methods.loadOptions.getAvatars.call(ctx);
	assert.deepEqual(
		options.map((o) => o.value),
		['default-female', 'v2-subject-1'],
	);
	assert.match(options[1].description, /transparent/);
});

// ---- File -----------------------------------------------------------------

test('file upload waits until ready', async () => {
	const r = await runNode({
		routes: [
			{ method: 'POST', path: '/files', reply: { status: 201, body: fx.file() } },
			{ method: 'GET', path: '/files/file_abc123', reply: { status: 200, body: fx.file({ status: 'ready' }) } },
		],
		params: { resource: 'file', operation: 'upload', binaryPropertyName: 'data', waitUntilReady: true },
		items: [binaryItem(Buffer.from('clip'))],
	});
	assert.equal(r.error, undefined);
	assert.equal(r.json.status, 'ready');
	assert.deepEqual(r.server.requests[0].parts.map((p) => p.name), ['purpose', 'file']);
});

test('file upload without waiting returns the processing file', async () => {
	const r = await runNode({
		routes: [{ method: 'POST', path: '/files', reply: { status: 201, body: fx.file() } }],
		params: { resource: 'file', operation: 'upload', binaryPropertyName: 'data', waitUntilReady: false },
		items: [binaryItem(Buffer.from('clip'))],
	});
	assert.equal(r.json.status, 'processing');
	assert.equal(r.server.requests.length, 1);
});

test('file upload with no binary data says which field is missing', async () => {
	const r = await runNode({
		params: { resource: 'file', operation: 'upload', binaryPropertyName: 'video', waitUntilReady: true },
	});
	assert.match(r.error.message, /'video'/);
});

test('file get and delete', async () => {
	const routes = [
		{ method: 'GET', path: '/files/file_abc123', reply: { status: 200, body: fx.file({ status: 'ready' }) } },
		{ method: 'DELETE', path: '/files/file_abc123', reply: { status: 200, body: { id: 'file_abc123', object: 'file', deleted: true } } },
	];
	const got = await runNode({ routes, params: { resource: 'file', operation: 'get', fileId: 'file_abc123' } });
	assert.equal(got.json.status, 'ready');
	const del = await runNode({ routes, params: { resource: 'file', operation: 'delete', fileId: 'file_abc123' } });
	assert.equal(del.json.deleted, true);
	assert.deepEqual(del.server.calls(), ['DELETE /files/file_abc123']);
});

// ---- Feedback and Usage -------------------------------------------------

test('feedback posts segment_id, rating and the optional fields', async () => {
	const r = await runNode({
		routes: [
			{
				method: 'POST',
				path: '/feedback',
				reply: { status: 201, body: { id: 'fb_1', object: 'feedback', segment_id: 'seg_1', created_at: fx.T0 } },
			},
		],
		params: {
			resource: 'feedback',
			operation: 'send',
			segmentId: 'seg_1',
			rating: 'bad',
			feedbackFields: { correction: 'Do you ship to New York?', comment: 'Signer approved this wording' },
		},
	});
	assert.deepEqual(r.server.requests[0].body, {
		segment_id: 'seg_1',
		rating: 'bad',
		correction: 'Do you ship to New York?',
		comment: 'Signer approved this wording',
	});
	assert.equal(r.server.requests[0].headers['Idempotency-Key'], undefined);
	assert.equal(r.json.id, 'fb_1');
});

test('usage defaults start_time to 30 days ago and repeats group_by', async () => {
	const r = await runNode({
		routes: [{ method: 'GET', path: '/usage', reply: { status: 200, body: { object: 'usage_report', data: [] } } }],
		params: {
			resource: 'usage',
			operation: 'get',
			startTime: '',
			usageOptions: { bucket: 'hour', groupBy: ['model', 'modality'], endTime: '2026-12-19T00:00:00Z' },
		},
	});
	const q = r.server.requests[0];
	assert.equal(q.qs.start_time, Math.floor(START_MS / 1000) - 30 * 86400);
	assert.equal(q.qs.end_time, Math.floor(Date.UTC(2026, 11, 19) / 1000));
	assert.equal(q.qs.bucket, 'hour');
	assert.deepEqual(q.qs.group_by, ['model', 'modality']);
	assert.equal(q.arrayFormat, 'repeat');
});

test('toUnixSeconds accepts ISO strings, seconds, milliseconds and Luxon-like objects', () => {
	assert.equal(toUnixSeconds('2026-12-01T00:00:00Z'), Math.floor(Date.UTC(2026, 11, 1) / 1000));
	assert.equal(toUnixSeconds(1766145600), 1766145600);
	assert.equal(toUnixSeconds(1766145600123), 1766145600);
	assert.equal(toUnixSeconds('1766145600'), 1766145600);
	assert.equal(toUnixSeconds({ toMillis: () => 1766145600999 }), 1766145600);
	assert.equal(toUnixSeconds(''), undefined);
	assert.equal(toUnixSeconds('not a date'), undefined);
});

test('an unknown resource and operation pair fails clearly', async () => {
	const r = await runNode({ params: { resource: 'usage', operation: 'delete' } });
	assert.match(r.error.message, /Unsupported operation/);
});
