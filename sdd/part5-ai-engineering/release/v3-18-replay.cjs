// 两份独立生产安装。每次运行都重启进程，仅共享临时的 Elpis 文件存储。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { candidateArchive } = require('../../../scripts/compat/candidate-archive');
const { environment } = require('../../../scripts/compat/verify');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const digest = file => 'sha512-' + createHash('sha512').update(fs.readFileSync(file)).digest('base64');

class LocalModel {
	async chat(messages) {
		const last = messages.at(-1);
		if (messages[0].content === 'child') return { role: 'assistant', content: 'read-' + last.content };
		if (last.role === 'tool') {
			const history = messages.filter(m => m.role === 'user').map(m => m.content);
			return { role: 'assistant', content: history.join('|') };
		}
		const args = { agent: 'child', input: last.content };
		return { role: 'assistant', content: '', tool_calls: [
			{ id: 'delegate', type: 'function', function: { name: 'invoke_agent', arguments: JSON.stringify(args) } }
		] };
	}
}

// 作为临时应用的 Job 运行，通过该应用安装的公开入口获取服务。
async function replay(ctx) {
	const assert = require('node:assert/strict');
	const { TraceService, LangGraphOrchestratorService } = require('@fsiaonma/elpis/nest');
	const traces = ctx.get(TraceService);
	const graph = ctx.get(LangGraphOrchestratorService);
	const { current, previous, stream } = ctx.input;
	async function verify({ runId, output, input }) {
		const root = await traces.load(runId);
		assert.equal(root.agentName, 'parent');
		assert.equal(root.output, output);
		const links = root.steps.filter(s => s.type === 'delegation');
		assert.equal(links.length, 1);
		const [link] = links;
		assert.equal(link.agent, 'child');
		assert.equal(link.status, 'done');
		const child = await traces.load(link.childRunId);
		assert.equal(child.agentName, 'child');
		assert.equal(child.output, 'read-' + input);
		assert.deepEqual(child.steps, link.steps);
	}
	for (const row of previous) await verify(row);
	let result;
	if (stream) {
		const deltas = [];
		for await (const event of graph.streamRun('parent', current, 'history')) {
			if (event.event === 'delta') deltas.push(event.data.content);
			if (event.event === 'done') result = event.data;
		}
		assert.equal(deltas.join(''), result.output);
	} else result = await graph.run('parent', current, 'history');
	const { runId, output, steps } = result;
	assert.equal(output, [...previous.map(row => row.input), current].join('|'));
	const child = steps.find(s => s.type === 'delegation');
	for (const id of [runId, child.childRunId]) assert.equal((await traces.flush(id)).persistence, 'saved');
	const row = { runId, output, input: current };
	await verify(row);
	return row;
}

function check(temp, old, candidate) {
	const env = { ...environment(temp, process.env.npm_config_cache || path.join(os.homedir(), '.npm')), _ENV: 'local' };
	const install = (name, pkg) => {
		const cwd = path.join(temp, name);
		const write = (file, body) => {
			fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
			fs.writeFileSync(path.join(cwd, file), body);
		};
		write('package.json', JSON.stringify({ name, private: true }));
		execFileSync('npm', ['install', '--omit=dev', '--engine-strict', '--offline', '--ignore-scripts', pkg.file],
			{ cwd, env, stdio: ['ignore', 'ignore', 'inherit'], timeout: 120000 });
		const entry = 'node_modules/@fsiaonma/elpis';
		const locked = read(path.join(cwd, 'package-lock.json')).packages[entry];
		assert.equal(locked.integrity, pkg.integrity);
		assert.equal(locked.version, pkg.version);
		assert.equal(read(path.join(cwd, entry, 'package.json')).version, pkg.version);
		write('config/config.default.js', `
			${LocalModel}
			module.exports = { ai: {
				store: { memory: { path: '../memory', maxTurns: 12 }, trace: { path: '../trace' } },
				llm: { default: 'offline', models: { offline: { use: LocalModel } } }
			} };
		`);
		write('config/config.local.js', 'module.exports = {};');
		for (const agent of ['parent', 'child']) {
			const tools = agent === 'parent' ? ['invoke_agent'] : [];
			write('dist/agents/' + agent + '.agent.js', 'module.exports = ' +
				JSON.stringify({ name: agent, prompt: agent, skills: [], tools }));
		}
		write('dist/jobs/replay.job.js', `module.exports = { name: 'replay', run: ${replay} };`);
		write('run.cjs', `
			require('@fsiaonma/elpis').jobStart('replay', { input: JSON.parse(process.argv[2]) })
				.then(row => require('node:fs').writeFileSync('result.json', JSON.stringify(row)))
				.catch(err => { console.error(err); process.exitCode = 1; });
		`);
		return cwd;
	};
	const before = install('before', old);
	const after = install('after', candidate);
	const previous = [], snapshots = new Map();
	for (const [cwd, current] of [[before, 'old'], [after, 'candidate'], [before, 'restored']]) {
		const input = { current, previous, stream: cwd === after };
		execFileSync(process.execPath, ['run.cjs', JSON.stringify(input)],
			{ cwd, env, stdio: ['ignore', 'ignore', 'inherit'], timeout: 30000 });
		const result = read(path.join(cwd, 'result.json'));
		assert.equal(result.input, current);
		previous.push(result);
		const saved = read(path.join(temp, 'memory/history.json'));
		assert.deepEqual(saved.messages, previous.flatMap(row => [
			{ role: 'user', content: row.input }, { role: 'assistant', content: row.output }
		]));
		for (const [file, hash] of snapshots) assert.equal(digest(file), hash);
		const dir = path.join(temp, 'trace');
		for (const file of fs.readdirSync(dir)) snapshots.set(path.join(dir, file), digest(path.join(dir, file)));
		assert.equal(snapshots.size, previous.length * 2);
	}
	console.log(JSON.stringify({ node: process.version, versions: [old.version, candidate.version, old.version],
		answers: previous.map(row => row.output), traces: snapshots.size, candidate: candidate.integrity }));
}

const [from, to] = process.argv.slice(2);
assert.ok(from && to && process.argv.length === 4, 'Expected V3-17 and V3-18 archives');
const old = { file: fs.realpathSync(from), version: '3.0.0-rc.2.17',
	integrity: 'sha512-uwjYyCYaHNZ3/mDwdqDUTGXzG8K5wASI681gm301Iu6I8iNC1uev/biJIsrIJ+d/E4EeErZQK9KyYuSQmQj9mQ==' };
assert.equal(digest(old.file), old.integrity);
const candidate = candidateArchive(to);
assert.equal(candidate.version, '3.0.0-rc.2.18');
const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-ai-replay-')));
try { check(temp, old, candidate); }
finally { fs.rmSync(temp, { recursive: true, force: true }); }
