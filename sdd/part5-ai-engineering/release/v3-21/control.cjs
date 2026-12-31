// Invoked by verify.cjs inside its disposable Sandbox installation.
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const { createRequire } = require('node:module');
const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');
const { run } = require('../../../../scripts/field/prepare');
const root = fs.realpathSync(process.env.TMPDIR);
assert.match(path.basename(root), /^ep21-\w+$/);
assert.equal(process.cwd(), path.join(root, 'sandbox'));
const local = createRequire(path.resolve('package.json'));
const demo = path.join(root, 'demo');
const { Lifecycle } = local('./dist/runner/lifecycle');
const { runnerServer } = local('./dist/runner/http');

async function control() {
	console.log('CHECK parser');
	const { image, samples } = require('./parser.cjs')(path.join(demo, 'mcp-servers/resume-parser-py/tests'));
	const seen = [];
	// Exercise the application protocol using measured results bound to the exact synthetic bytes.
	// No invocation of the dedicated Linux engine or arbitrary uploaded code.
	const engine = {
		async run({ operation, inputPath, signal }) {
			signal.throwIfAborted();
			assert.equal(operation, 'parse_resume');
			const bytes = fs.readFileSync(inputPath);
			const sample = samples.find(s => s.bytes.equals(bytes));
			assert.ok(sample);
			seen.push(sample.file);
			return { status: sample.code ? 'failed' : 'succeeded', exitCode: sample.code,
				cleanup: 'removed', stdout: sample.stdout };
		}
	};
	const state = path.join(root, 'state');
	const socket = path.join(root, 'control.sock');
	const token = randomBytes(32).toString('hex');
	Object.assign(process.env, { _ENV: 'beta', PORT: '0', SANDBOX_SOCKET: socket, SANDBOX_SERVICE_TOKEN: token });
	const life = new Lifecycle(state, engine, async () => {}, Date.now, ['parse_resume']);
	const runner = runnerServer(life);
	let app;
	try {
		await life.sweep();
		runner.listen(socket);
		await once(runner, 'listening');
		console.log('CHECK control');
		app = await local('./server').start();
		const { port, address } = app.getHttpServer().address();
		assert.equal(address, '127.0.0.1');
		const host = 'http://127.0.0.1:' + port;
		const signed = require(path.join(demo, 'scripts/sign-headers')).buildSignHeaders;
		const call = (url, options) => fetch(host + url, { ...options, signal: AbortSignal.timeout(4000) });
		assert.equal((await call('/api/ai/agent/list')).status, 404);
		const inputs = '/api/sandbox/v1/inputs';
		assert.equal((await (await call(inputs, { method: 'POST' })).json()).code, 445);
		const rejected = await call(inputs, { method: 'POST', headers: signed({ 'Content-Type': 'application/pdf' }) });
		assert.equal((await rejected.json()).code, 'SANDBOX_UNAUTHORIZED');
		assert.equal(seen.length, 0);
		const { SANDBOX_SOCKET, ...env } = process.env;
		await run(demo, { ...env, RESUME_SANDBOX_ENABLED: '1', RESUME_SANDBOX_PORT: String(port) },
			'beta', process.execPath, [require.resolve('./demo.cjs')]);
		assert.deepEqual(seen, ['single-column.pdf', 'empty.pdf']);
		assert.deepEqual(fs.readdirSync(path.join(state, 'inputs')), []);
	} finally {
		await app?.close();
		if (runner.listening) await new Promise(resolve => runner.close(resolve));
		await life.close(true);
	}
	const db = new DatabaseSync(path.join(state, 'state.sqlite'), { readOnly: true });
	try {
		const rows = db.prepare('SELECT outcome, cleaned FROM tasks ORDER BY rowid').all();
		assert.deepEqual(rows.map(r => [r.outcome, r.cleaned]), [['SUCCEEDED', 1], ['SANDBOX_EMPTY_TEXT', 1]]);
		assert.equal(db.prepare('SELECT COUNT(*) AS n FROM inputs').get().n, 0);
		fs.writeFileSync(path.join(root, 'sandbox.json'), JSON.stringify({ image,
			parserExitCodes: samples.map(s => s.code), replay: seen, tasks: rows, dedicatedLinux: false }));
	} finally { db.close(); }
}

control().catch(error => {
	const line = error.stack?.match(/(parser|control)\.cjs:(\d+):/);
	console.error('CHECK ' + (line ? line[1] + '-' + line[2] : 'control-error') + ' ' + (error.code || 'FAILED'));
	process.exitCode = 1;
});
