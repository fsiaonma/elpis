// 在独立进程运行一次，退出后父进程才能冻结目录。只使用演练配置与本地模型。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { jobStart, serverStart } = require('@fsiaonma/elpis');
const { TraceService } = require('@fsiaonma/elpis/nest');

async function probe() {
	const [expected, legacy, scoped] = process.argv.slice(2);
	const result = await jobStart('replay', { input: expected.split('|').at(-1) });
	assert.equal(result.output, expected);
	assert.equal(JSON.parse(fs.readFileSync('history/old.json')).messages.at(-1).content, expected);
	if (!legacy) return;

	const signed = require('./_signed');
	require('./config/config.default').ai.access = () => ({
		scope: 'trial-account', authorize: action => action.type === 'run' || action.type === 'trace',
		present: output => output
	});
	const app = await serverStart();
	try {
		const { address, port } = app.getHttpServer().address();
		assert.equal(address, '127.0.0.1');
		const url = 'http://127.0.0.1:' + port + '/api/ai/';
		const traces = app.get(TraceService);
		const load = id => fetch(url + 'trace/' + id, { headers: signed(), signal: AbortSignal.timeout(5000) })
			.then(res => res.json());
		const old = await traces.load(legacy);
		assert.equal(old.runId, legacy);
		assert.equal(old.output, 'before');
		assert.equal(old.owner, undefined);
		const denied = await load(legacy);
		assert.equal(denied.code, 40401);
		assert.equal(denied.data, undefined);
		const res = await fetch(url + 'agent/run', {
			method: 'POST', headers: { ...signed(), 'Content-Type': 'application/json' },
			body: JSON.stringify({ agent: 'echo', input: scoped.split('|').at(-1), threadId: 'old' }),
			signal: AbortSignal.timeout(5000)
		});
		const body = await res.json();
		assert.equal(body.success, true);
		assert.equal(body.data.output, scoped);
		const { runId } = body.data;
		assert.deepEqual(await traces.flush(runId), { execution: 'completed', persistence: 'saved' });
		assert.equal((await load(runId)).data.runId, runId);
		assert.ok((await traces.load(runId)).owner);
		assert.equal(JSON.parse(fs.readFileSync('history/old.json')).messages.at(-1).content, expected);
	} finally { await app.close(); }
}

probe().catch(error => { console.error(error); process.exitCode = 1; });
