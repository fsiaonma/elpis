// 从指定的独立消费端加载同一归档。Nginx 前端只监听专属 Unix 套接字，后端只监听回环。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { once } = require('node:events');
const { createRequire } = require('node:module');
const { spawnSync, spawn } = require('node:child_process');
const { setTimeout: sleep } = require('node:timers/promises');
const { candidateArchive } = require('../../../scripts/compat/candidate-archive');
const signed = require('../../../test/ai/_signed');

const report = { node: process.version, paths: [] };
let stage = 'install';
const pending = new Set();

async function bounded(task) {
	let timer;
	try {
		return await Promise.race([task, new Promise((_, reject) => {
			timer = setTimeout(() => reject(Error('deadline')), 5000);
		})]);
	} finally { clearTimeout(timer); }
}

async function proxy(dir, port) {
	const socketPath = path.join(dir, 'front.sock');
	assert.ok(socketPath.length < 100);
	const version = spawnSync('nginx', ['-v'], { encoding: 'utf8' });
	assert.equal(version.status, 0);
	report.nginx = version.stderr.match(/nginx\/[\d.]+/)[0];
	fs.writeFileSync('nginx.conf', `
		daemon off;
		master_process off;
		error_log stderr crit;
		pid nginx.pid;
		events { worker_connections 128; }
		http {
			access_log off;
			client_body_temp_path body;
			proxy_temp_path proxy;
			fastcgi_temp_path fastcgi;
			uwsgi_temp_path uwsgi;
			scgi_temp_path scgi;
			server {
				listen unix:front.sock;
				underscores_in_headers on;
				location / {
					proxy_http_version 1.1;
					proxy_set_header Connection "";
					proxy_buffering on;
					proxy_ignore_client_abort off;
					proxy_pass http://127.0.0.1:${port};
				}
			}
		}
	`);
	const child = spawn('nginx', ['-p', dir + '/', '-e', 'stderr', '-c', 'nginx.conf'], { stdio: 'ignore' });
	const exited = once(child, 'exit');
	const stop = async () => {
		if (child.exitCode === null) child.kill('SIGTERM');
		await bounded(exited);
	};
	try {
		await bounded((async () => {
			for (let n = 0; n < 300; n++) {
				if (child.exitCode !== null) throw Error('nginx');
				if (fs.existsSync(socketPath)) return;
				await sleep(10);
			}
			throw Error('nginx');
		})());
		return { socketPath, stop };
	} catch (error) { await stop(); throw error; }
}

let barrier, blocked;
const history = new Map();
class LocalModel {
	async chat(messages, { signal }) {
		const input = messages.at(-1).content;
		if (input === 'wait') {
			blocked.started.resolve();
			await once(signal, 'abort');
			blocked.cancelled.resolve();
			return { role: 'assistant', content: 'private-discard' };
		}
		history.set(input, messages.filter(m => m.role === 'user').map(m => m.content));
		if (barrier) {
			if (++barrier.entered === 3) barrier.resolve();
			await bounded(barrier.promise);
		}
		return { role: 'assistant', content: 'private-' + input };
	}
}

function access(req) {
	const id = req.get('test-user');
	if (!['a', 'b', 'deny'].includes(id)) return null;
	return { scope: 'private-' + id, authorize: () => id !== 'deny', present: () => 'visible-' + id };
}

async function trial(name, endpoint, traces, rounds) {
	const agent = new http.Agent({ keepAlive: true, maxSockets: 8 });
	const counts = { name, rounds: 0, status: {}, success: 0, codes: {}, saved: 0, cancelled: 0 };
	report.paths.push(counts);
	const increment = (obj, key) => { obj[key] = (obj[key] || 0) + 1; };
	function issue(user, { stream = false, threadId, input, trace, sign = true }) {
		const path = trace ? '/trace/' + trace : '/agent/run' + (stream ? '/stream' : '');
		const state = { route: trace ? 'trace' : stream ? 'sse' : 'http', phase: 'open' };
		pending.add(state);
		const headers = Promise.withResolvers();
		const req = http.request({ ...endpoint, agent, method: trace ? 'GET' : 'POST', path: '/api/ai' + path,
			headers: { 'content-type': 'application/json', 'test-user': user, ...(sign ? signed() : {}) } });
		const result = new Promise((resolve, reject) => {
			req.on('error', reject);
			req.on('response', res => {
				state.status = res.statusCode;
				state.phase = 'headers';
				increment(counts.status, res.statusCode);
				headers.resolve();
				const chunks = [];
				res.on('error', reject);
				res.on('data', chunk => { state.phase = 'body'; chunks.push(chunk); });
				res.on('end', () => {
					state.phase = 'end';
					resolve({ res, text: Buffer.concat(chunks).toString('utf8') });
				});
			});
		});
		req.end(trace ? undefined : JSON.stringify({ agent: 'echo', input, threadId, scope: 'forged' }));
		return { req, headers: headers.promise, result, state };
	}
	async function call(user, options, code) {
		const { req, result, state } = issue(user, options);
		try {
			const { res, text } = await bounded(result);
			assert.ok(res.complete);
			assert.equal(res.statusCode, options.trace || options.sign === false || (code && !options.stream) ? 200 : 201);
			assert.doesNotMatch(text, /private-|forged/);
			if (!code) assert.match(res.headers['cache-control'], /no-store/);
			let body;
			if (options.stream && options.sign !== false) {
				assert.match(res.headers['content-type'], /^text\/event-stream/);
				assert.ok(text.endsWith('\n\n'));
				const parts = text.trim().split('\n\n').map(block => block.split('\n'));
				assert.deepEqual(parts.map(([event]) => event.slice(7)), code ? ['done'] : ['step', 'delta', 'step', 'done']);
				body = JSON.parse(parts.at(-1)[1].slice(6));
				if (!code) assert.equal(JSON.parse(parts[1][1].slice(6)).content, body.data.output);
			} else body = JSON.parse(text);
			state.code = Number.isInteger(body.code) ? body.code : null;
			if (code) {
				assert.equal(body.success, false);
				assert.equal(body.code, code);
				increment(counts.codes, code);
			} else {
				assert.equal(body.success, true);
				if (!options.trace) {
					assert.equal(body.data.output, 'visible-' + user);
					assert.equal(body.data.threadId, options.threadId);
					assert.deepEqual(await traces.flush(body.data.runId), { execution: 'completed', persistence: 'saved' });
					counts.saved++;
				}
				counts.success++;
			}
			pending.delete(state);
			return body;
		} finally { if (pending.has(state)) req.destroy(); }
	}

	try {
		stage = name + '/refusal';
		await call('a', { sign: false, stream: true }, 445);
		await call('none', {}, 40301);
		await call('deny', { stream: true }, 40301);
		assert.equal(history.size, 0);
		for (let i = 0; i < rounds; i++) {
			stage = name + '/concurrent';
			const threadId = name + '-' + i;
			barrier = { ...Promise.withResolvers(), entered: 0 };
			const [first] = await Promise.all([
				call('a', { threadId, input: 'one' }), call('a', { threadId, input: 'two', stream: true }),
				call('b', { threadId, input: 'other' })
			]);
			barrier = undefined;
			for (const key of ['one', 'two', 'other']) assert.deepEqual(history.get(key), [key]);
			stage = name + '/continue';
			await Promise.all([call('a', { threadId, input: 'again' }), call('b', { threadId, input: 'next', stream: true })]);
			assert.deepEqual(history.get('again').slice(0, -1).sort(), ['one', 'two']);
			assert.deepEqual(history.get('next'), ['other', 'next']);
			stage = name + '/trace';
			const trace = first.data.runId;
			const [own] = await Promise.all([call('a', { trace }), call('b', { trace }, 40401), call('deny', { trace }, 40401)]);
			assert.equal(own.data.runId, trace);
			assert.equal(own.metadata.trace.persistence, 'saved');
			history.clear();
			counts.rounds++;
		}

		for (const stream of [false, true]) {
			stage = name + (stream ? '/sse-abort' : '/http-abort');
			const files = fs.readdirSync('.elpis/memory').sort();
			blocked = { started: Promise.withResolvers(), cancelled: Promise.withResolvers() };
			const { req, headers, result, state } = issue('a', { stream, input: 'wait' });
			const closed = result.catch(() => {});
			try {
				await bounded(blocked.started.promise);
				if (stream) await bounded(headers);
				const [id] = traces.activeRuns.keys();
				assert.equal(traces.activeRuns.size, 1);
				req.destroy();
				await bounded(Promise.all([blocked.cancelled.promise, closed]));
				await bounded((async () => {
					while (traces.status(id).execution === 'running') await sleep(5);
				})());
				assert.deepEqual(await traces.flush(id), { execution: 'cancelled', persistence: 'saved' });
				assert.equal((await traces.load(id)).output, 'Run aborted.');
				assert.deepEqual(fs.readdirSync('.elpis/memory').sort(), files);
				counts.cancelled++;
				pending.delete(state);
			} finally { req.destroy(); }
		}
		for (const map of [traces.activeRuns, traces.writes, traces.busy, traces.readers]) assert.equal(map.size, 0);
	} finally { agent.destroy(); }
}

async function main() {
	const [dir, file, n = '50'] = process.argv.slice(2);
	const rounds = Number(n);
	assert.ok(Number.isInteger(rounds) && rounds > 0 && rounds <= 500);
	const candidate = candidateArchive(file);
	const root = fs.realpathSync(dir);
	const local = createRequire(path.join(root, 'package.json'));
	const locked = local('./package-lock.json').packages['node_modules/@fsiaonma/elpis'];
	assert.equal(locked.integrity, candidate.integrity);
	assert.equal(locked.version, candidate.version);
	const pkg = path.join(root, 'node_modules/@fsiaonma/elpis');
	assert.equal(fs.realpathSync(local.resolve('@fsiaonma/elpis')), path.join(pkg, 'index.js'));
	assert.equal(local('./node_modules/@fsiaonma/elpis/package.json').version, candidate.version);
	report.integrity = candidate.integrity;
	const cwd = process.cwd();
	const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-v19-')));
	let app, front;
	try {
		process.chdir(tmp);
		process.env._ENV = 'local';
		process.env.PORT = '0';
		process.env.IP = '127.0.0.1';
		stage = 'start';
		const { serverStart } = local('@fsiaonma/elpis');
		const { TraceService } = local('@fsiaonma/elpis/nest');
		fs.mkdirSync('config');
		fs.mkdirSync('dist/agents', { recursive: true });
		fs.writeFileSync('config/config.default.js', 'module.exports = {};');
		fs.writeFileSync('config/config.local.js', 'module.exports = {};');
		require(path.resolve('config/config.default.js')).ai = {
			access, llm: { default: 'local', models: { local: { use: LocalModel } } }
		};
		fs.writeFileSync('dist/agents/echo.agent.js', "module.exports = {name:'echo',prompt:'echo',skills:[],tools:[]};");
		app = await serverStart();
		const traces = app.get(TraceService);
		const { port, address } = app.getHttpServer().address();
		assert.equal(address, '127.0.0.1');
		await trial('direct', { port, host: address }, traces, rounds);
		stage = 'proxy-start';
		front = await proxy(tmp, port);
		await trial('proxy', { socketPath: front.socketPath }, traces, rounds);
		assert.equal(pending.size, 0);
		stage = 'complete';
	} finally {
		process.chdir(cwd);
		try { if (front) await front.stop(); }
		finally {
			try { if (app) await app.close(); }
			finally { fs.rmSync(tmp, { recursive: true, force: true }); }
		}
	}
}

module.exports = { proxy };

if (require.main === module) main().then(() => console.log(JSON.stringify({ ...report, stage }))).catch(error => {
	const kind = error.message === 'deadline' ? 'deadline' : error.code === 'ERR_ASSERTION' ? 'assertion' : 'runtime';
	console.error(JSON.stringify({ ...report, stage, kind, pending: [...pending] }));
	process.exitCode = 1;
});
