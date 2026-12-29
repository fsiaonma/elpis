const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter, once } = require('node:events');
const { setImmediate: tick } = require('node:timers/promises');
const request = require('supertest');
const { NestFactory } = require('@nestjs/core');
const { HttpException } = require('@nestjs/common');
const { AppModule } = require('../../dist/app.module');
const { ConfigService, TraceService } = require('@fsiaonma/elpis/nest');
const { AiController } = require('../../dist/ai/ai.controller');
const { MEMORY_STORE, TRACE_STORE } = require('../../dist/ai/store/store.interface');
const { FileMemoryStore } = require('../../dist/ai/store/reference/file-memory.store');
const { AllExceptionsFilter } = require('../../dist/common/filters/all-exceptions.filter');
const { ApiSignGuard } = require('../../dist/common/guards/api-sign.guard');
const signed = require('./_signed');

const run = '/api/ai/agent/run';
const body = { agent: 'echo', input: 'private-input', threadId: 'same' };
const frames = response => response.text.trim().split('\n\n').map(block => {
	const [event, data] = block.split('\n');
	return [event.slice(7), JSON.parse(data.slice(6))];
});

describe('V3-19 签名、响应结束和持久化边界', function() {
	this.timeout(10000);
	let app, tmp, cwd, client, traces, memory, policy, inputs, presentations;
	const post = (stream = false) => client.post(run + (stream ? '/stream' : '')).set(signed()).send(body)
		.timeout({ response: 2500, deadline: 5000 });
	beforeEach(async () => {
		cwd = process.cwd();
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-http-'));
		process.chdir(tmp);
		inputs = []; presentations = 0;
		policy = { scope: 'private-one', authorize: () => true, present() { presentations++; return 'approved'; } };
		class Model {
			async chat(messages) {
				inputs.push(messages);
				return { role: 'assistant', content: 'private-answer' };
			}
		}
		fs.mkdirSync('config');
		fs.mkdirSync('dist/agents', { recursive: true });
		fs.writeFileSync('config/config.default.js', 'module.exports = {};');
		fs.writeFileSync('config/config.local.js', 'module.exports = {};');
		fs.writeFileSync('dist/agents/echo.agent.js', "module.exports = {name:'echo',prompt:'echo',skills:[],tools:[]};");
		require(path.resolve('config/config.default.js')).ai = {
			access: () => policy, llm: { default: 'local', models: { local: { use: Model } } }
		};
		app = await NestFactory.create(AppModule.register(), { logger: false, abortOnError: false });
		const config = app.get(ConfigService);
		const log = { logger: { info() {}, error() {} } };
		app.useGlobalFilters(new AllExceptionsFilter(config, log));
		app.useGlobalGuards(new ApiSignGuard(config, log), {
			canActivate(ctx) {
				const http = ctx.switchToHttp();
				const status = Number(http.getRequest().headers['test-status']);
				if (status === 302) http.getResponse().setHeader('Location', '/login');
				if (status) throw new HttpException('private-policy', status);
				return true;
			}
		});
		await app.listen(0, '127.0.0.1');
		client = request(app.getHttpServer());
		traces = app.get(TraceService);
		memory = app.get(MEMORY_STORE);
	});

	afterEach(async () => {
		try {
			app.getHttpServer().closeAllConnections();
			await app.close();
		} finally {
			process.chdir(cwd);
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});

	for (const status of [403, 302]) {
		it('业务 Guard 的 ' + status + ' 异常在未发送响应时明确结束', async () => {
			const res = await post().set('test-status', String(status)).redirects(0);
			assert.equal(res.status, status);
			if (status === 302) assert.equal(res.headers.location, '/login');
			else assert.equal(res.body.code, 40301);
			assert.doesNotMatch(res.text, /private-/);
			assert.equal(inputs.length, 0);
		});
	}
	it('已发送的重定向和已关闭的连接都不重复处理', () => {
		const filter = new AllExceptionsFilter({}, {});
		for (const response of [{ headersSent: true }, { writableEnded: true }, { destroyed: true }]) {
			for (const code of [403, 302]) {
				filter.catch(new HttpException('private', code), { switchToHttp: () => ({ getResponse: () => response }) });
			}
		}
	});

	it('时间戳异常或超过前后窗口时签名校验仍然拒绝，不分派请求', async () => {
		const codes = [];
		for (const st of ['invalid', Date.now() + 700000, Date.now() - 700000]) {
			const res = await client.post(run).set(signed(st)).send(body);
			codes.push(res.body.code);
		}
		assert.deepEqual(codes, [445, 445, 445]);
		assert.equal(inputs.length, 0);
	});

	it('回答和个人列表禁止缓存，SSE 关闭代理缓冲，提交后只投影一次', async () => {
		const response = await post(true);
		assert.equal(response.headers['x-accel-buffering'], 'no');
		const events = frames(response);
		assert.deepEqual(events.map(e => e[0]), ['step', 'delta', 'step', 'done']);
		const done = events.at(-1)[1];
		assert.equal(events[1][1].content, done.data.output);
		assert.equal(done.data.output, 'approved');
		assert.equal(presentations, 1);
		for (const res of [response, await post(), ...await Promise.all(['agent/list', 'tool/list', 'trace/' + done.data.runId]
			.map(url => client.get('/api/ai/' + url).set(signed())))]) {
			assert.match(res.headers['cache-control'] || '', /no-store/);
			assert.doesNotMatch(res.text, /private-/);
		}
	});

	it('记忆提交失败时普通及流式都报错，不能提前交付回答或最终步骤，执行 Trace 独立保存', async () => {
		const save = memory.save.bind(memory);
		memory.save = async () => { throw Error('private-storage'); };
		const ordinary = await post();
		const stream = await post(true);
		assert.equal(ordinary.body.code, 50000);
		assert.deepEqual(frames(stream).filter(([name]) => name === 'done'), [['done', ordinary.body]]);
		assert.doesNotMatch(ordinary.text + stream.text, /private-|approved|event: delta|"type":"final"/);
		assert.equal(traces.states.size, 2);
		for (const id of traces.states.keys()) {
			assert.deepEqual(await traces.flush(id), { execution: 'completed', persistence: 'saved' });
			assert.equal((await traces.load(id)).output, 'private-answer');
		}
		memory.save = save;
		assert.equal((await post()).body.success, true);
		assert.equal(inputs.at(-1).length, 2);
	});

	for (const stream of [false, true]) {
		it('授权期间断开 ' + (stream ? 'SSE' : 'HTTP') + '，迟到的批准不能再读会话或创建运行', async () => {
			let reads = 0;
			memory.load = async () => { reads++; return null; };
			const entered = Promise.withResolvers(), decision = Promise.withResolvers();
			policy.authorize = () => { entered.resolve(); return decision.promise; };
			const server = app.getHttpServer();
			const response = once(server, 'request');
			const pending = post(stream);
			pending.end(() => {});
			const [, res] = await response;
			await entered.promise;
			const disconnected = once(res, 'close');
			pending.abort();
			await disconnected;
			decision.resolve(true);
			await tick();
			assert.equal(reads, 0);
			assert.equal(traces.states.size, 0);
			assert.equal(inputs.length, 0);
		});
	}

	it('Trace 最终写入失败时只向本人提供失败回执，恢复后新运行可正常保存', async () => {
		const store = app.get(TRACE_STORE);
		const save = store.save.bind(store);
		store.save = async (row, signal) => {
			if (row.output) throw Error('private-store');
			return save(row, signal);
		};
		const done = frames(await post(true)).at(-1)[1];
		assert.equal(done.success, true);
		const id = done.data.runId;
		const status = await traces.flush(id);
		assert.deepEqual(status, { execution: 'completed', persistence: 'failed', reason: 'store' });
		const get = () => client.get('/api/ai/trace/' + id).set(signed());
		const own = await get();
		assert.deepEqual(own.body.metadata.trace, status);
		assert.doesNotMatch(own.text, /private-/);
		policy.scope = 'other';
		const other = await get();
		assert.equal(other.body.code, 40401);
		assert.doesNotMatch(other.text, /private-|persistence|execution/);
		store.save = save;
		const recovered = await post();
		assert.equal((await traces.flush(recovered.body.data.runId)).persistence, 'saved');
	});

	it('Trace 读取断连时通知 Store，忽略取消的读取保留容量直至结束', async () => {
		const waiting = Promise.withResolvers(), release = Promise.withResolvers();
		app.get(TRACE_STORE).load = (_id, signal) => { waiting.resolve(signal); return release.promise; };
		const response = once(app.getHttpServer(), 'request');
		const pending = client.get('/api/ai/trace/previous').set(signed());
		pending.end(() => {});
		const [, res] = await response;
		const signal = await waiting.promise;
		const disconnected = once(res, 'close');
		pending.abort();
		await disconnected;
		try {
			assert.equal(signal.aborted, true);
			assert.equal(traces.readers.size, 1);
		} finally { release.resolve(null); }
		await tick();
		assert.equal(traces.readers.size, 0);
	});

	for (const close of [false, true]) {
		it('SSE 写满后' + (close ? '断开，取消运行并释放监听' : '等待 drain 才发送下一帧'), async () => {
			const first = Promise.withResolvers(), sent = [];
			const res = Object.assign(new EventEmitter(), {
				setHeader() {}, flushHeaders() {}, end() {},
				write(raw) { sent.push(raw.split('\n')[0]); first.resolve(); return sent.length !== 1; }
			});
			const task = app.get(AiController).agentRunStream(body, res, { res });
			await first.promise;
			await tick();
			try {
				assert.equal(res.listenerCount('drain'), 1);
				assert.equal(sent.length, 1);
			} finally {
				if (close) res.destroyed = true;
				res.emit(close ? 'close' : 'drain');
				await task;
			}
			assert.equal(res.listenerCount('drain') + res.listenerCount('close') + res.listenerCount('error'), 0);
			assert.deepEqual(sent, close ? ['event: step'] : ['event: step', 'event: delta', 'event: step', 'event: done']);
			const [id] = traces.states.keys();
			assert.equal((await traces.flush(id)).execution, close ? 'cancelled' : 'completed');
		});
	}

	it('终态被写入缓冲区后发生传输错误，不补发第二个 done', async () => {
		const sent = [];
		const res = Object.assign(new EventEmitter(), {
			setHeader() {}, flushHeaders() {}, end() {}, destroy() { this.destroyed = true; },
			write(raw) {
				sent.push(raw.split('\n')[0]);
				if (!raw.startsWith('event: done')) return true;
				if (sent.length === 4) queueMicrotask(() => this.emit('error', Error('write failed')));
				return sent.length > 4;
			}
		});
		await app.get(AiController).agentRunStream(body, res, { res });
		assert.equal(sent.filter(line => line === 'event: done').length, 1);
		assert.equal(res.listenerCount('drain') + res.listenerCount('close') + res.listenerCount('error'), 0);
	});

	it('默认记忆文件写到一半失败，旧检查点仍能完整读取并可继续写入', async () => {
		const store = new FileMemoryStore(tmp);
		const previous = { threadId: 'history', updatedAt: 1, messages: [] };
		await store.save(previous);
		const original = fs.promises.writeFile;
		fs.promises.writeFile = async (file, data, options) => {
			if (path.dirname(file) !== tmp) return original(file, data, options);
			await original(file, '{', options);
			throw Error('interrupted');
		};
		try { await assert.rejects(store.save({ ...previous, updatedAt: 2 }), /interrupted/); }
		finally { fs.promises.writeFile = original; }
		assert.deepEqual(await store.load('history'), previous);
		assert.deepEqual(fs.readdirSync(tmp).filter(file => file.endsWith('.tmp') || file.startsWith('history')), ['history.json']);
		await store.save({ ...previous, updatedAt: 3 });
		assert.equal((await store.load('history')).updatedAt, 3);
	});
});
