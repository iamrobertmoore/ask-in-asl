'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const pkg = require('../package.json');
const { SignSpeak } = require('../dist/nodes/SignSpeak/SignSpeak.node.js');
const { SignSpeakTrigger } = require('../dist/nodes/SignSpeak/SignSpeakTrigger.node.js');
const { SignSpeakApi } = require('../dist/credentials/SignSpeakApi.credentials.js');

const node = new SignSpeak().description;
const trigger = new SignSpeakTrigger().description;
const cred = new SignSpeakApi();

test('the action node is usable as an AI Agent tool', () => {
	assert.equal(node.usableAsTool, true);
	assert.equal(node.name, 'signSpeak');
	assert.deepEqual(node.credentials, [{ name: 'signSpeakApi', required: true }]);
});

test('every operation has an action label, as n8n tool use needs', () => {
	const ops = node.properties.filter((p) => p.name === 'operation');
	assert.ok(ops.length >= 5);
	for (const op of ops) {
		for (const o of op.options) assert.ok(o.action, `${o.value} has no action`);
	}
});

test('every resource has an operation selector', () => {
	const resources = node.properties.find((p) => p.name === 'resource').options.map((o) => o.value);
	for (const r of resources) {
		assert.ok(
			node.properties.some((p) => p.name === 'operation' && p.displayOptions.show.resource.includes(r)),
			`${r} has no operations`,
		);
	}
});

test('options lists are sorted by name, per n8n lint rules', () => {
	for (const p of [...node.properties, ...trigger.properties]) {
		if (p.type !== 'options' || !p.options || p.name === 'responseFormat') continue;
		const names = p.options.map((o) => o.name);
		assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)), `${p.name} options are not sorted`);
	}
});

test('boolean descriptions start with "Whether"', () => {
	const walk = (props) => {
		for (const p of props) {
			if (p.type === 'boolean' && p.description) assert.match(p.description, /^Whether /, p.name);
			if (p.options && p.type === 'collection') walk(p.options);
		}
	};
	walk(node.properties);
});

test('the trigger polls and has no inputs', () => {
	assert.equal(trigger.polling, true);
	assert.deepEqual(trigger.inputs, []);
	assert.equal(trigger.group[0], 'trigger');
});

test('the credential sends a Bearer header and tests against /models', () => {
	assert.equal(cred.name, 'signSpeakApi');
	assert.equal(cred.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.apiKey}}');
	assert.equal(cred.test.request.url, '/models');
	const key = cred.properties.find((p) => p.name === 'apiKey');
	assert.equal(key.typeOptions.password, true);
});

test('package.json points n8n at files the build produced', () => {
	for (const f of [...pkg.n8n.credentials, ...pkg.n8n.nodes]) {
		assert.ok(fs.existsSync(path.join(__dirname, '..', f)), `${f} missing`);
	}
	assert.ok(fs.existsSync(path.join(__dirname, '..', 'dist/nodes/SignSpeak/signspeak.svg')));
	assert.ok(fs.existsSync(path.join(__dirname, '..', 'dist/credentials/signspeak.svg')));
	assert.ok(pkg.keywords.includes('n8n-community-node-package'));
	assert.deepEqual(pkg.files, ['dist']);
	assert.equal(Object.keys(pkg.dependencies ?? {}).length, 0, 'community nodes must have no runtime dependencies');
});

test('the example workflows parse and use this package\'s node types', () => {
	const dir = path.join(__dirname, '..', 'workflows');
	const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
	assert.ok(files.length >= 1);
	for (const f of files) {
		const wf = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
		assert.ok(Array.isArray(wf.nodes) && wf.connections, f);
		assert.ok(wf.nodes.some((n) => n.type.startsWith('n8n-nodes-signspeak.')), `${f} uses no Sign-Speak node`);
		for (const n of wf.nodes.filter((x) => x.type.startsWith('n8n-nodes-signspeak.'))) {
			assert.ok(['n8n-nodes-signspeak.signSpeak', 'n8n-nodes-signspeak.signSpeakTrigger'].includes(n.type), n.type);
		}
		for (const target of Object.keys(wf.connections)) {
			assert.ok(wf.nodes.some((n) => n.name === target), `${f}: connection from unknown node ${target}`);
		}
	}
});
