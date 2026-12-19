'use strict';
/**
 * A mocked n8n context and HTTP layer. No network, no real waiting.
 *
 * `server` answers requests from a route table and records every request and
 * response, so tests can assert call order and the conformance test can check
 * them against the OpenAPI spec.
 */

const transport = require('../../dist/nodes/SignSpeak/transport.js');

const BASE = 'https://api.sign-speak.com/v1';
const START_MS = Date.UTC(2026, 11, 19, 12, 0, 0);

/** Replaces the clock with one that only moves when something sleeps. */
function fakeClock() {
	const original = { ...transport.clock };
	const state = { now: START_MS, sleeps: [] };
	transport.clock.now = () => state.now;
	transport.clock.random = () => 1;
	transport.clock.sleep = async (ms) => {
		state.sleeps.push(ms);
		state.now += ms;
	};
	state.restore = () => Object.assign(transport.clock, original);
	return state;
}

function parseMultipart(body, contentType) {
	const m = /boundary=(.+)$/.exec(contentType || '');
	if (!m) return undefined;
	const boundary = Buffer.from(`--${m[1]}`);
	const parts = [];
	let pos = body.indexOf(boundary);
	while (pos !== -1) {
		const start = pos + boundary.length;
		if (body.slice(start, start + 2).toString() === '--') break;
		const next = body.indexOf(boundary, start);
		const chunk = body.slice(start + 2, next - 2); // strip leading CRLF and trailing CRLF
		const sep = chunk.indexOf('\r\n\r\n');
		const head = chunk.slice(0, sep).toString('utf8');
		const data = chunk.slice(sep + 4);
		const name = /name="([^"]*)"/.exec(head)?.[1];
		const filename = /filename="([^"]*)"/.exec(head)?.[1];
		const type = /Content-Type: (.+)/i.exec(head)?.[1]?.trim();
		parts.push({ name, filename, contentType: type, data, value: filename ? undefined : data.toString('utf8') });
		pos = next;
	}
	return parts;
}

/**
 * routes: [{ method, path: string | RegExp, reply: response | response[] | (req) => response }]
 * A response is { status, headers?, body? }. An array is consumed in order,
 * the last entry repeating.
 */
function createServer(routes = [], downloads = {}) {
	const requests = [];
	const exchanges = [];
	const counters = new Map();

	function handle(options, authenticated) {
		const url = new URL(options.url);
		const path = url.href.startsWith(BASE) ? url.href.slice(BASE.length).split('?')[0] : url.pathname;
		const headers = { ...(options.headers || {}) };
		if (authenticated) headers.Authorization = 'Bearer s8k_sk_test_key';
		let body = options.body;
		let parts;
		const ct = headers['Content-Type'] || headers['content-type'];
		if (Buffer.isBuffer(body) && /multipart/.test(ct || '')) parts = parseMultipart(body, ct);
		const req = {
			method: options.method || 'GET',
			url: options.url,
			path,
			qs: options.qs ? JSON.parse(JSON.stringify(options.qs)) : {},
			headers,
			body: parts ? undefined : body === undefined ? undefined : JSON.parse(JSON.stringify(body)),
			parts,
			authenticated,
			arrayFormat: options.arrayFormat,
			encoding: options.encoding,
		};
		requests.push(req);
		return req;
	}

	async function httpRequestWithAuthentication(credentialName, options) {
		if (credentialName !== 'signSpeakApi') throw new Error(`unexpected credential ${credentialName}`);
		const req = handle(options, true);
		const route = routes.find(
			(r) => r.method === req.method && (typeof r.path === 'string' ? r.path === req.path : r.path.test(req.path)),
		);
		if (!route) {
			const res = { statusCode: 418, headers: {}, body: { error: { code: 'unmatched_mock', message: `${req.method} ${req.path}` } } };
			exchanges.push({ req, res, unmatched: true });
			return res;
		}
		let reply = route.reply;
		if (typeof reply === 'function') reply = reply(req, requests);
		if (Array.isArray(reply)) {
			const n = counters.get(route) ?? 0;
			counters.set(route, n + 1);
			reply = reply[Math.min(n, reply.length - 1)];
		}
		if (reply instanceof Error) {
			exchanges.push({ req, res: { network: true } });
			throw reply;
		}
		const res = { statusCode: reply.status ?? 200, headers: reply.headers ?? { 'request-id': 'req_test' }, body: reply.body };
		exchanges.push({ req, res });
		return res;
	}

	async function httpRequest(options) {
		const req = handle(options, false);
		const data = downloads[options.url];
		if (!data) throw new Error(`no download mocked for ${options.url}`);
		exchanges.push({ req, res: { download: true } });
		return data;
	}

	return {
		requests,
		exchanges,
		httpRequestWithAuthentication,
		httpRequest,
		/** API calls only, as "METHOD /path". */
		calls: () => requests.filter((r) => r.authenticated).map((r) => `${r.method} ${r.path}`),
	};
}

function binaryItem(data, fileName = 'question.mp4', mimeType = 'video/mp4', json = {}) {
	return {
		json,
		binary: {
			data: { data: Buffer.from(data).toString('base64'), fileName, mimeType, fileSize: String(data.length) },
		},
	};
}

const NODE = {
	id: '7c1f0c7e-2f4d-4c43-9a43-5e2f1b0a9d11',
	name: 'Sign-Speak',
	type: 'n8n-nodes-signspeak.signSpeak',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};

function createExecuteContext({
	server,
	params = {},
	items = [{ json: {} }],
	executionId = 'exec-1001',
	continueOnFail = false,
	node = NODE,
} = {}) {
	const paramsFor = (i) => (Array.isArray(params) ? params[i] : params);
	const ctx = {
		getInputData: () => items,
		getNode: () => node,
		getExecutionId: () => executionId,
		continueOnFail: () => continueOnFail,
		getCredentials: async () => ({ apiKey: 's8k_sk_test_key', baseUrl: BASE }),
		getNodeParameter(name, i, fallback) {
			const p = paramsFor(i) || {};
			return p[name] === undefined ? fallback : p[name];
		},
		helpers: {
			httpRequestWithAuthentication: (...args) => server.httpRequestWithAuthentication(...args),
			httpRequest: (...args) => server.httpRequest(...args),
			assertBinaryData(i, prop) {
				const b = items[i]?.binary?.[prop];
				if (!b) throw new Error(`This operation expects the node's input data to contain a binary file '${prop}'`);
				return b;
			},
			async getBinaryDataBuffer(i, prop) {
				return Buffer.from(items[i].binary[prop].data, 'base64');
			},
			async prepareBinaryData(buffer, fileName, mimeType) {
				return { data: buffer.toString('base64'), fileName, mimeType, fileSize: String(buffer.length) };
			},
		},
	};
	return ctx;
}

function createPollContext({ server, params = {}, staticData = {}, mode = 'trigger' } = {}) {
	return {
		getNode: () => ({ ...NODE, name: 'Sign-Speak Trigger', type: 'n8n-nodes-signspeak.signSpeakTrigger' }),
		getMode: () => mode,
		getActivationMode: () => 'activate',
		getWorkflowStaticData: () => staticData,
		getCredentials: async () => ({ apiKey: 's8k_sk_test_key', baseUrl: BASE }),
		getNodeParameter(name, fallback) {
			return params[name] === undefined ? fallback : params[name];
		},
		helpers: {
			httpRequestWithAuthentication: (...args) => server.httpRequestWithAuthentication(...args),
			httpRequest: (...args) => server.httpRequest(...args),
		},
	};
}

module.exports = {
	BASE,
	START_MS,
	NODE,
	fakeClock,
	createServer,
	createExecuteContext,
	createPollContext,
	binaryItem,
	parseMultipart,
};
