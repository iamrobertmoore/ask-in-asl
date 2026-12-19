// The conformance test checks our requests against Sign-Speak's published OpenAPI spec.
// The spec is Sign-Speak's document, so it is downloaded at test time rather than committed.
const fs = require('node:fs');
const path = require('node:path');

const target = path.join(__dirname, '..', 'test', 'fixtures', 'sign-speak-openapi.json');
if (fs.existsSync(target)) process.exit(0);
fetch('https://docs.sign-speak.com/openapi.json')
	.then((r) => {
		if (!r.ok) throw new Error(`HTTP ${r.status}`);
		return r.text();
	})
	.then((text) => {
		JSON.parse(text);
		fs.mkdirSync(path.dirname(target), { recursive: true });
		fs.writeFileSync(target, text);
		console.log('Downloaded the Sign-Speak OpenAPI spec for the conformance test.');
	})
	.catch((e) => {
		console.error(`Could not download the Sign-Speak OpenAPI spec: ${e.message}`);
		process.exit(1);
	});
