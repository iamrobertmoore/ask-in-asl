'use strict';
/**
 * Just enough JSON Schema (2020-12, as used by Sign-Speak's OpenAPI 3.2 spec)
 * to check our requests and our mock responses against the published contract.
 *
 * Strict mode also rejects object keys a schema does not declare, unless it
 * allows additional properties. That is the check that matters most: every
 * field the node sends must exist in the spec.
 */

const path = require('node:path');
const spec = require(path.join(__dirname, '..', 'fixtures', 'sign-speak-openapi.json'));

function resolve(schema) {
	let s = schema;
	const seen = new Set();
	while (s && s.$ref) {
		if (seen.has(s.$ref)) throw new Error(`circular $ref ${s.$ref}`);
		seen.add(s.$ref);
		const target = s.$ref.replace(/^#\//, '').split('/').reduce((o, k) => o?.[k], spec);
		if (!target) throw new Error(`unresolved $ref ${s.$ref}`);
		const { $ref: _ref, ...rest } = s;
		s = { ...target, ...rest };
	}
	return s;
}

function typeOf(v) {
	if (v === null) return 'null';
	if (Array.isArray(v)) return 'array';
	if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
	return typeof v;
}

function typeMatches(want, v) {
	const t = typeOf(v);
	return want === t || (want === 'number' && t === 'integer');
}

/** Names of all properties a schema declares, through allOf/oneOf/anyOf/$ref. */
function declaredKeys(schema, acc = new Set()) {
	const s = resolve(schema);
	if (!s || typeof s !== 'object') return acc;
	for (const k of Object.keys(s.properties ?? {})) acc.add(k);
	for (const sub of s.allOf ?? []) declaredKeys(sub, acc);
	return acc;
}

function allowsExtra(schema) {
	const s = resolve(schema);
	if (s.additionalProperties === true || (s.additionalProperties && typeof s.additionalProperties === 'object')) return true;
	return (s.allOf ?? []).some(allowsExtra);
}

function hasObjectShape(schema) {
	const s = resolve(schema);
	return Boolean(s.properties) || (s.allOf ?? []).some(hasObjectShape);
}

function validate(value, schema, opts = {}, at = '$', checkUnknown = Boolean(opts.strict)) {
	const errors = [];
	const s = resolve(schema);
	if (!s || Object.keys(s).length === 0) return errors;

	if (s.const !== undefined && value !== s.const) errors.push(`${at}: expected const ${JSON.stringify(s.const)}`);
	if (s.enum && !s.enum.some((e) => e === value)) errors.push(`${at}: ${JSON.stringify(value)} not in enum ${JSON.stringify(s.enum)}`);
	if (s.type) {
		const types = Array.isArray(s.type) ? s.type : [s.type];
		if (!types.some((t) => typeMatches(t, value))) {
			errors.push(`${at}: expected ${types.join('|')}, got ${typeOf(value)}`);
			return errors;
		}
	}
	if (typeof value === 'string') {
		if (s.pattern && !new RegExp(s.pattern).test(value)) errors.push(`${at}: "${value}" does not match ${s.pattern}`);
		if (s.minLength !== undefined && value.length < s.minLength) errors.push(`${at}: shorter than ${s.minLength}`);
		if (s.maxLength !== undefined && value.length > s.maxLength) errors.push(`${at}: longer than ${s.maxLength}`);
	}
	if (typeof value === 'number') {
		if (s.minimum !== undefined && value < s.minimum) errors.push(`${at}: below ${s.minimum}`);
		if (s.maximum !== undefined && value > s.maximum) errors.push(`${at}: above ${s.maximum}`);
	}
	if (Array.isArray(value) && s.items) {
		value.forEach((v, i) => errors.push(...validate(v, s.items, opts, `${at}[${i}]`)));
		if (s.maxItems !== undefined && value.length > s.maxItems) errors.push(`${at}: more than ${s.maxItems} items`);
	}
	if (value && typeof value === 'object' && !Array.isArray(value)) {
		for (const req of s.required ?? []) {
			if (!(req in value)) errors.push(`${at}: missing required "${req}"`);
		}
		for (const [k, sub] of Object.entries(s.properties ?? {})) {
			if (k in value) errors.push(...validate(value[k], sub, opts, `${at}.${k}`));
		}
		const closed = s.additionalProperties === false;
		if ((checkUnknown || closed) && hasObjectShape(s) && !allowsExtra(s)) {
			const known = declaredKeys(s);
			for (const k of Object.keys(value)) {
				if (!known.has(k)) errors.push(`${at}: "${k}" is not in the spec`);
			}
		}
	}
	for (const sub of s.allOf ?? []) {
		// Branches are checked loosely; unknown keys are judged on the union above.
		errors.push(...validate(value, sub, opts, at, false));
	}
	const alternatives = s.oneOf ?? s.anyOf;
	if (alternatives) {
		const results = alternatives.map((alt) => validate(value, alt, opts, at));
		const passing = results.filter((r) => r.length === 0).length;
		if (s.oneOf ? passing !== 1 : passing === 0) {
			errors.push(
				`${at}: matched ${passing} of ${alternatives.length} alternatives (${results
					.map((r) => r[0] ?? 'ok')
					.join(' | ')})`,
			);
		}
	}
	return errors;
}

/** Finds the spec operation for a method and concrete path. */
function findOperation(method, concretePath) {
	for (const [template, item] of Object.entries(spec.paths)) {
		const re = new RegExp(`^${template.replace(/\{[^}]+\}/g, '[^/]+')}$`);
		if (re.test(concretePath) && item[method.toLowerCase()]) {
			const op = item[method.toLowerCase()];
			const params = [...(item.parameters ?? []), ...(op.parameters ?? [])].map(resolve);
			return { template, op, params };
		}
	}
	return undefined;
}

function responseSchema(op, status) {
	const r = op.responses?.[String(status)];
	if (!r) return undefined;
	const res = resolve(r);
	return res.content?.['application/json']?.schema ?? null;
}

module.exports = { spec, resolve, validate, findOperation, responseSchema };
