// Local diagnostic only. Never register a runner or accept user input.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

module.exports = function parse(corpus) {
	const image = 'sha256:016a7aa7f9041b75dba8c27d3311f76ba3345bb1e82562b19110c53730d6265e';
	const docker = (...args) => spawnSync('docker', ['--host=unix:///var/run/docker.sock', ...args],
		{ timeout: 20000, maxBuffer: 262144, env: { PATH: process.env.PATH } });
	const probe = docker('image', 'inspect', '--format', '{{.Id}}', image);
	assert.equal(probe.status, 0);
	assert.equal(probe.stdout.toString().trim(), image);
	const expected = JSON.parse(readFileSync(path.join(corpus, 'expected-fields.json')));
	const samples = [];
	for (const [file, code] of [['single-column.pdf', 0], ['two-column.pdf', 0], ['sample.docx', 0],
		['empty.pdf', 3], ['empty.docx', 3], ['corrupt.pdf', 4], ['corrupt.docx', 4]]) {
		const name = 'elpis-beta-' + randomUUID();
		const source = path.join(corpus, 'fixtures', file);
		const result = docker('run', '--rm', '--pull=never', '--name', name, '--network=none', '--read-only',
			'--user=65532:65532', '--cap-drop=ALL', '--security-opt=no-new-privileges',
			'--memory=256m', '--memory-swap=256m', '--cpus=1', '--pids-limit=32', '--ulimit', 'cpu=5:5',
			'--mount', 'type=bind,src=' + source + ',dst=/input/document' + path.extname(file) + ',readonly', image);
		if (result.error) docker('rm', '-f', name);
		const remaining = docker('ps', '-aq', '--filter', 'name=^/' + name + '$');
		assert.equal(remaining.status, 0);
		assert.equal(remaining.stdout.length, 0);
		assert.equal(result.status, code);
		const { raw_text, ...fields } = JSON.parse(result.stdout);
		if (!code) {
			assert.ok(raw_text.includes('SYNTH_S3_MARKER'));
			assert.deepEqual(fields, expected[file]);
		} else assert.equal(fields.error, code === 3 ? 'empty_text' : 'corrupt');
		samples.push({ file, bytes: readFileSync(source), code, stdout: result.stdout });
	}
	return { image, samples };
};
