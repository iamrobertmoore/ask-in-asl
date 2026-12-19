'use strict';
/**
 * Conformance against Sign-Speak's published OpenAPI spec (saved copy in
 * test/fixtures, v1.0.0-draft, fetched 18 Dec 2026 from
 * https://docs.sign-speak.com/openapi.json).
 *
 * Drives every operation through the mocked HTTP layer, then checks each
 * request the node sent (path, method, query, headers, JSON or multipart
 * body) and each mock response it was given against the spec. A field the
 * node sends that the spec does not declare fails the test.
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const { runNode, runPoll } = require('./helpers/run');
const { binaryItem, createServer } = require('./helpers/mock');
const fx = require('./helpers/fixtures');
const { spec, resolve, validate, findOperation, responseSchema } = require('./helpers/schema');

const OUT_URL = 'https://storage.sign-speak.example/out/slggen_abc123.mp4?sig=abc';
const CAP_URL = 'https://storage.sign-speak.example/cap/slrtx_abc123.srt?sig=1';

const translationTranslate = (over) => ({
	resource: 'signTranslation',
	operation: 'translate',
	inputSource: 'binary',
	binaryPropertyName: 'data',
	model: 'iris.5.glance',
	hint: 'A question to a shop',
	responseFormat: 'json',
	waitForCompletion: true,
	options: { metadata: '{"order_id":"o_1"}' },
	...over,
});

function apiRoutes() {
	let createdMeta = null;
	return [
		{ method: 'GET', path: '/sign/translations', reply: { status: 200, body: fx.list([fx.translation({ status: 'completed' })], false) } },
		{ method: 'POST', path: '/files', reply: { status: 201, body: fx.file() } },
		{ method: 'GET', path: '/files/file_abc123', reply: { status: 200, body: fx.file({ status: 'ready' }) } },
		{ method: 'DELETE', path: '/files/file_abc123', reply: { status: 200, body: { id: 'file_abc123', object: 'file', deleted: true } } },
		{
			method: 'POST',
			path: '/sign/translations',
			reply: (req) => {
				createdMeta = req.body.metadata;
				return {
					status: 202,
					headers: { 'request-id': 'req_1', location: '/v1/sign/translations/slrtx_abc123' },
					body: fx.translation({ metadata: createdMeta }),
				};
			},
		},
		{
			method: 'GET',
			path: '/sign/translations/slrtx_abc123',
			reply: () => ({
				status: 200,
				body: fx.translation({
					status: 'completed',
					metadata: createdMeta,
					caption_file: { file_id: 'file_cap', url: CAP_URL, expires_at: fx.T0 + 60, mime_type: 'application/x-subrip' },
				}),
			}),
		},
		{ method: 'POST', path: '/sign/translations/slrtx_abc123/cancel', reply: { status: 200, body: fx.translation({ status: 'canceled' }) } },
		{ method: 'POST', path: '/sign/generations', reply: { status: 202, body: fx.generation() } },
		{ method: 'GET', path: '/sign/generations/slggen_abc123', reply: { status: 200, body: fx.generation({ status: 'completed' }) } },
		{
			method: 'POST',
			path: '/feedback',
			reply: { status: 201, body: { id: 'fb_1', object: 'feedback', segment_id: 'seg_1', created_at: fx.T0 } },
		},
		{
			method: 'GET',
			path: '/usage',
			reply: {
				status: 200,
				body: {
					object: 'usage_report',
					quota: {
						period: 'rolling_30d',
						input_seconds: { limit_seconds: 36000, used_seconds: 120.5 },
						reviewed_seconds: { limit_seconds: null, used_seconds: 0 },
					},
					data: [
						{
							start_time: fx.T0 - 86400,
							end_time: fx.T0,
							model: 'iris.5.glance',
							modality: 'slr',
							line: 'slr',
							input_seconds: 120.5,
							reviewed_seconds: 0,
							requests: 6,
							credits: 0.251,
						},
					],
				},
			},
		},
		{
			method: 'GET',
			path: '/avatars',
			reply: { status: 200, body: fx.list([{ id: 'v2-subject-1', object: 'avatar', name: 'Subject 1', custom: false }]) },
		},
	];
}

const downloads = { [OUT_URL]: Buffer.from('mp4'), [CAP_URL]: Buffer.from('srt') };

const SCENARIOS = [
	{ params: translationTranslate(), items: [binaryItem(Buffer.from('v'))] },
	{ params: translationTranslate({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4', responseFormat: 'srt' }) },
	{ params: translationTranslate({ inputSource: 'fileId', fileId: 'file_abc123', responseFormat: 'vtt', model: 'iris.5.gaze' }) },
	{ params: { resource: 'signTranslation', operation: 'get', translationId: 'slrtx_abc123', downloadCaptions: true } },
	{ params: { resource: 'signTranslation', operation: 'list', returnAll: false, limit: 5, filters: { status: 'completed' } } },
	{ params: { resource: 'signTranslation', operation: 'cancel', translationId: 'slrtx_abc123' } },
	{
		params: {
			resource: 'signGeneration',
			operation: 'generate',
			text: 'Your order shipped today.',
			avatar: 'v2-subject-1',
			background: 'solid',
			backgroundColor: '#1f4fd8',
			waitForCompletion: true,
			downloadVideo: true,
			outputBinaryProperty: 'data',
			generationOptions: { metadata: '{"ticket":"t_9"}', model: 'slg.3.md' },
		},
	},
	{ params: { resource: 'signGeneration', operation: 'get', generationId: 'slggen_abc123', downloadVideo: true } },
	{ params: { resource: 'file', operation: 'upload', binaryPropertyName: 'data', waitUntilReady: true }, items: [binaryItem(Buffer.from('v'))] },
	{ params: { resource: 'file', operation: 'get', fileId: 'file_abc123' } },
	{ params: { resource: 'file', operation: 'delete', fileId: 'file_abc123' } },
	{
		params: {
			resource: 'feedback',
			operation: 'send',
			segmentId: 'seg_1',
			rating: 'bad',
			feedbackFields: { correction: 'Do you ship to New York?', comment: 'approved by signer' },
		},
	},
	{
		params: {
			resource: 'usage',
			operation: 'get',
			startTime: '2026-11-19T00:00:00Z',
			usageOptions: { endTime: '2026-12-19T00:00:00Z', bucket: 'day', groupBy: ['model', 'api_key', 'modality'] },
		},
	},
];

/** Error responses the node must understand, checked against the spec too. */
const ERROR_CASES = [
	['POST', '/sign/translations', fx.apiError(402, 'insufficient_credits')],
	['POST', '/sign/translations', fx.apiError(409, 'file_not_ready')],
	['POST', '/sign/translations', fx.apiError(413, 'payload_too_large')],
	['POST', '/sign/translations', fx.apiError(422, 'unsupported_media')],
	['POST', '/sign/translations', fx.apiError(429, 'quota_exceeded')],
	['POST', '/sign/translations', { ...fx.apiError(429, 'rate_limited'), headers: { 'retry-after': '1' } }],
	['POST', '/sign/translations', fx.apiError(503, 'overloaded')],
];

async function collectExchanges() {
	const exchanges = [];
	for (const s of SCENARIOS) {
		const r = await runNode({ routes: apiRoutes(), downloads, ...s });
		assert.equal(r.error, undefined, `scenario ${s.params.resource}.${s.params.operation} threw: ${r.error?.message}`);
		exchanges.push(...r.server.exchanges);
	}
	for (const [method, path, reply] of ERROR_CASES) {
		const r = await runNode({
			routes: [{ method, path, reply }],
			params: translationTranslate({ inputSource: 'url', videoUrl: 'https://cdn.example.com/q.mp4' }),
		});
		assert.ok(r.error, `${reply.body.error.code} should fail the item`);
		exchanges.push(...r.server.exchanges);
	}
	// Trigger and load-options requests.
	const poll = await runPoll({
		routes: apiRoutes(),
		params: { event: 'completedOrFailed', options: {} },
		staticData: { watermark: fx.T0 - 10, recent: {} },
	});
	exchanges.push(...poll.server.exchanges);
	const { SignSpeak } = require('../dist/nodes/SignSpeak/SignSpeak.node.js');
	const { createExecuteContext } = require('./helpers/mock');
	const server = createServer(apiRoutes());
	await new SignSpeak().methods.loadOptions.getAvatars.call(createExecuteContext({ server }));
	exchanges.push(...server.exchanges);
	return exchanges.filter((e) => e.req.authenticated);
}

let cached;
async function exchanges() {
	cached ??= await collectExchanges();
	return cached;
}

test('every request maps to an operation in the spec', async () => {
	for (const { req } of await exchanges()) {
		assert.ok(findOperation(req.method, req.path), `${req.method} ${req.path} is not in the spec`);
	}
});

test('every request is authenticated with a Bearer key', async () => {
	for (const { req } of await exchanges()) {
		assert.match(req.headers.Authorization, /^Bearer s8k_/);
	}
});

test('query parameters exist in the spec and have valid values', async () => {
	for (const { req } of await exchanges()) {
		const { op, params, template } = findOperation(req.method, req.path);
		for (const [name, value] of Object.entries(req.qs)) {
			const p = params.find((x) => x.in === 'query' && x.name === name);
			assert.ok(p, `${req.method} ${template}: query "${name}" is not in the spec (${op.operationId})`);
			const errors = validate(value, p.schema);
			assert.deepEqual(errors, [], `${template} ?${name}=${JSON.stringify(value)}`);
		}
		for (const p of params.filter((x) => x.in === 'query' && x.required)) {
			assert.ok(p.name in req.qs, `${template}: required query "${p.name}" missing`);
		}
	}
});

test('Idempotency-Key is only sent where the spec accepts it, and is well formed', async () => {
	let sent = 0;
	for (const { req } of await exchanges()) {
		const key = req.headers['Idempotency-Key'];
		if (key === undefined) continue;
		sent++;
		const { params, template } = findOperation(req.method, req.path);
		const p = params.find((x) => x.in === 'header' && x.name === 'Idempotency-Key');
		assert.ok(p, `${req.method} ${template} does not take an Idempotency-Key`);
		assert.deepEqual(validate(key, p.schema), []);
		assert.match(key, /^[\x21-\x7e]+$/, 'visible ASCII only');
	}
	assert.ok(sent >= 3, 'creates carry keys');
});

test('JSON bodies use only fields the spec declares, with valid values', async () => {
	let checked = 0;
	for (const { req } of await exchanges()) {
		if (req.body === undefined) continue;
		const { op, template } = findOperation(req.method, req.path);
		const schema = op.requestBody?.content?.['application/json']?.schema;
		assert.ok(schema, `${req.method} ${template} takes no JSON body`);
		assert.deepEqual(validate(req.body, schema, { strict: true }), [], `${req.method} ${template}`);
		checked++;
	}
	assert.ok(checked >= 8);
});

test('multipart uploads match the spec, with purpose before file', async () => {
	let checked = 0;
	for (const { req } of await exchanges()) {
		if (!req.parts) continue;
		const { op } = findOperation(req.method, req.path);
		const schema = resolve(op.requestBody.content['multipart/form-data'].schema);
		const names = req.parts.map((p) => p.name);
		for (const n of names) assert.ok(n in schema.properties, `part "${n}" is not in the spec`);
		for (const n of schema.required) assert.ok(names.includes(n), `required part "${n}" missing`);
		assert.ok(names.indexOf('purpose') < names.indexOf('file'), 'purpose must come before file');
		const purpose = req.parts.find((p) => p.name === 'purpose').value;
		assert.deepEqual(validate(purpose, schema.properties.purpose), []);
		checked++;
	}
	assert.ok(checked >= 2);
});

test('every mock response the node was given matches the spec response schema', async () => {
	for (const { req, res, unmatched } of await exchanges()) {
		assert.ok(!unmatched, `unmatched mock for ${req.method} ${req.path}`);
		if (res.network) continue;
		const { op, template } = findOperation(req.method, req.path);
		const schema = responseSchema(op, res.statusCode);
		assert.ok(schema !== undefined, `${req.method} ${template}: status ${res.statusCode} is not documented`);
		if (schema) {
			assert.deepEqual(
				validate(res.body, schema, { strict: true }),
				[],
				`${req.method} ${template} ${res.statusCode} mock`,
			);
		}
	}
});

test('every operation the node offers is exercised against the spec', async () => {
	const hit = new Set();
	for (const { req } of await exchanges()) hit.add(findOperation(req.method, req.path).op.operationId);
	const expected = [
		'createFile',
		'getFile',
		'deleteFile',
		'createSignTranslation',
		'listSignTranslations',
		'getSignTranslation',
		'cancelSignTranslation',
		'createSignGeneration',
		'getSignGeneration',
		'createFeedback',
		'getUsage',
		'listAvatars',
	];
	assert.deepEqual(expected.filter((id) => !hit.has(id)), []);
});

test('the credential test endpoint exists and needs no parameters', () => {
	const { SignSpeakApi } = require('../dist/credentials/SignSpeakApi.credentials.js');
	const cred = new SignSpeakApi();
	const found = findOperation('GET', cred.test.request.url);
	assert.equal(found.op.operationId, 'listModels');
	assert.equal(found.params.filter((p) => p.required).length, 0);
	assert.equal(spec.servers[0].url, cred.properties.find((p) => p.name === 'baseUrl').default);
});

test('the model choices are iris.5 recognition aliases, default included in the spec', () => {
	// The spec's ModelAlias examples name iris.5.glance; the other three come from
	// the docs' "Choosing a recognition model" table.
	const { SLR_MODELS } = require('../dist/nodes/SignSpeak/descriptions.js');
	for (const m of SLR_MODELS) assert.match(m, /^iris\.5\.(glimpse|glance|view|gaze)$/);
	assert.ok(JSON.stringify(spec.components.schemas.ModelAlias).includes('iris.5.glance'));
});

test('the validator itself rejects an undeclared field (self-check)', () => {
	const schema = spec.paths['/sign/translations'].post.requestBody.content['application/json'].schema;
	const errors = validate({ model: 'iris.5.glance', input: { file_id: 'f' }, language: 'en' }, schema, { strict: true });
	assert.ok(errors.some((e) => e.includes('"language" is not in the spec')), errors.join('\n'));
	const bad = validate({ model: 'iris.5.glance', input: { file_id: 'f', url: 'https://x' } }, schema, { strict: true });
	assert.ok(bad.length > 0, 'two input forms at once must fail oneOf');
});
