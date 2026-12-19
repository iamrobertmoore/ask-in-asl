'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { NodeApiError } = require('n8n-workflow');

const { runPoll } = require('./helpers/run');
const fx = require('./helpers/fixtures');
const { baseline, selectNew, GRACE_SECONDS } = require('../dist/nodes/SignSpeak/watermark.js');

const done = (id, completedAt, over = {}) =>
	fx.translation({ id, status: 'completed', created_at: completedAt - 20, completed_at: completedAt, ...over });

// ---- Watermark (pure) ----------------------------------------------------

test('baseline adopts the newest completed_at and emits nothing', () => {
	const s = baseline([done('a', 100), done('b', 90)], 5000);
	assert.equal(s.watermark, 100);
	assert.deepEqual(Object.keys(s.recent).sort(), ['a', 'b']);
});

test('baseline with no jobs starts from now', () => {
	assert.equal(baseline([], 5000).watermark, 5000);
});

test('selectNew emits each job once, oldest first', () => {
	let state = baseline([done('a', 100)], 0);
	const r1 = selectNew(state, [done('c', 130), done('b', 120), done('a', 100)]);
	assert.deepEqual(r1.emit.map((t) => t.id), ['b', 'c']);
	state = r1.next;
	assert.equal(state.watermark, 130);
	const r2 = selectNew(state, [done('c', 130), done('b', 120), done('a', 100)]);
	assert.deepEqual(r2.emit, []);
});

test('two jobs finishing in the same second are both emitted, once', () => {
	let state = baseline([done('a', 100)], 0);
	const r1 = selectNew(state, [done('b', 100), done('a', 100)]);
	assert.deepEqual(r1.emit.map((t) => t.id), ['b']);
	const r2 = selectNew(r1.next, [done('c', 100), done('b', 100), done('a', 100)]);
	assert.deepEqual(r2.emit.map((t) => t.id), ['c']);
});

test('a job that shows up late, inside the grace window, is still emitted', () => {
	const state = baseline([done('a', 1000)], 0);
	const r = selectNew(state, [done('late', 1000 - GRACE_SECONDS + 1), done('a', 1000)]);
	assert.deepEqual(r.emit.map((t) => t.id), ['late']);
});

test('jobs older than the grace window are ignored', () => {
	const state = baseline([done('a', 1000)], 0);
	const r = selectNew(state, [done('old', 1000 - GRACE_SECONDS - 1)]);
	assert.deepEqual(r.emit, []);
});

test('the remembered IDs are pruned as the watermark moves on', () => {
	let state = baseline([done('a', 100)], 0);
	state = selectNew(state, [done('b', 100 + GRACE_SECONDS + 50)]).next;
	assert.deepEqual(Object.keys(state.recent), ['b']);
});

test('jobs without completed_at are skipped', () => {
	const state = baseline([], 0);
	const r = selectNew(state, [fx.translation({ id: 'x', status: 'completed', completed_at: null })]);
	assert.deepEqual(r.emit, []);
});

// ---- Poll -----------------------------------------------------------------

function listRoute(pages) {
	return {
		method: 'GET',
		path: '/sign/translations',
		reply: (req) => {
			const byStatus = pages[req.qs.status] ?? [[]];
			const index = req.qs.after ? byStatus.findIndex((p) => p.after === req.qs.after) : 0;
			const page = byStatus[index] ?? { data: [] };
			const data = Array.isArray(page) ? page : page.data;
			const hasMore = index < byStatus.length - 1;
			return { status: 200, body: fx.list(data, hasMore) };
		},
	};
}

test('first poll sets a baseline and emits nothing; the next emits only new jobs, once', async () => {
	const staticData = {};
	const params = { event: 'completed', options: {} };

	const first = await runPoll({ routes: [listRoute({ completed: [[done('old', fx.T0)]] })], params, staticData });
	assert.equal(first.output, null);
	assert.equal(staticData.watermark, fx.T0);
	assert.equal(first.server.requests[0].qs.status, 'completed');
	assert.equal(first.server.requests[0].qs.limit, 100);

	const second = await runPoll({
		routes: [listRoute({ completed: [[done('new', fx.T0 + 30), done('old', fx.T0)]] })],
		params,
		staticData,
	});
	assert.deepEqual(second.output[0].map((o) => o.json.id), ['new']);
	assert.equal(second.output[0][0].json.text.length > 0, true);

	const third = await runPoll({
		routes: [listRoute({ completed: [[done('new', fx.T0 + 30), done('old', fx.T0)]] })],
		params,
		staticData,
	});
	assert.equal(third.output, null);
});

test('"completed or failed" asks for both statuses and emits both', async () => {
	const staticData = baseline([], fx.T0);
	const failed = fx.translation({
		id: 'bad',
		status: 'failed',
		completed_at: fx.T0 + 5,
		error: { type: 'invalid_request_error', code: 'unsupported_media', message: 'x', param: null },
	});
	const r = await runPoll({
		routes: [listRoute({ completed: [[done('good', fx.T0 + 10)]], failed: [[failed]] })],
		params: { event: 'completedOrFailed', options: {} },
		staticData,
	});
	assert.deepEqual(r.server.requests.map((q) => q.qs.status), ['completed', 'failed']);
	assert.deepEqual(r.output[0].map((o) => o.json.id), ['bad', 'good']);
});

test('manual "Fetch Test Event" returns the newest job and leaves the watermark alone', async () => {
	const staticData = { watermark: fx.T0 + 999, recent: {} };
	const r = await runPoll({
		routes: [listRoute({ completed: [[done('b', fx.T0 + 20), done('a', fx.T0 + 10)]] })],
		params: { event: 'completed', options: {} },
		staticData,
		mode: 'manual',
	});
	assert.deepEqual(r.output[0].map((o) => o.json.id), ['b']);
	assert.equal(staticData.watermark, fx.T0 + 999);
});

test('the poll pages back until jobs were created before the lookback window', async () => {
	const w = fx.T0;
	const staticData = { watermark: w, recent: {} };
	const pages = {
		completed: [
			{ data: [done('p1', w + 100, { created_at: w - 60 })] },
			{ after: 'p1', data: [done('p2', w + 90, { created_at: w - 3 * 3600 })] },
			{ after: 'p2', data: [done('p3', w + 80, { created_at: w - 7 * 3600 })] },
			{ after: 'p3', data: [done('p4', w + 70, { created_at: w - 8 * 3600 })] },
		],
	};
	const r = await runPoll({ routes: [listRoute(pages)], params: { event: 'completed', options: { lookbackHours: 6 } }, staticData });
	assert.equal(r.server.requests.length, 3, 'stops after the page that crosses the 6 h line');
	assert.deepEqual(r.output[0].map((o) => o.json.id), ['p3', 'p2', 'p1']);
});

test('an API error in the trigger surfaces as a NodeApiError', async () => {
	const r = await runPoll({
		routes: [{ method: 'GET', path: '/sign/translations', reply: fx.apiError(401, 'invalid_api_key') }],
		params: { event: 'completed', options: {} },
		staticData: {},
	});
	assert.ok(r.error instanceof NodeApiError);
	assert.equal(r.error.message, 'Sign-Speak rejected the API key');
});
