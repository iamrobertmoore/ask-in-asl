'use strict';

const { SignSpeak } = require('../../dist/nodes/SignSpeak/SignSpeak.node.js');
const { SignSpeakTrigger } = require('../../dist/nodes/SignSpeak/SignSpeakTrigger.node.js');
const { createServer, createExecuteContext, createPollContext, fakeClock } = require('./mock');

/** Runs the action node once. Returns the output or the thrown error, never throws. */
async function runNode({ routes = [], downloads = {}, server, ...ctxOptions } = {}) {
	const clock = fakeClock();
	const srv = server ?? createServer(routes, downloads);
	const ctx = createExecuteContext({ server: srv, ...ctxOptions });
	let output;
	let error;
	try {
		output = (await new SignSpeak().execute.call(ctx))[0];
	} catch (e) {
		error = e;
	} finally {
		clock.restore();
	}
	return { server: srv, output, error, sleeps: clock.sleeps, json: output?.[0]?.json };
}

async function runPoll({ routes = [], server, nowMs, ...ctxOptions } = {}) {
	const clock = fakeClock();
	if (nowMs !== undefined) clock.now = nowMs;
	const srv = server ?? createServer(routes);
	const ctx = createPollContext({ server: srv, ...ctxOptions });
	let output;
	let error;
	try {
		output = await new SignSpeakTrigger().poll.call(ctx);
	} catch (e) {
		error = e;
	} finally {
		clock.restore();
	}
	return { server: srv, output, error };
}

module.exports = { runNode, runPoll };
