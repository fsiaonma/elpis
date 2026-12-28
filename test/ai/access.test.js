const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const request = require('supertest');
const { setTimeout: delay } = require('node:timers/promises');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../../dist/app.module');
const { ConfigService, ToolRegistryService, stepsSucceeded } = require('@fsiaonma/elpis/nest');
const { TraceService } = require('../../dist/ai/trace/trace.service');
const { ApiSignGuard } = require('../../dist/common/guards/api-sign.guard');

function fixture(file, value) {
	fs.writeFileSync(file, 'module.exports = {};');
	Object.assign(require(path.resolve(file)), value);
}

function events(res) {
	return res.text.trim().split('\n\n').map(block => ({
		event: block.split('\n')[0].slice(7), data: JSON.parse(block.split('\n')[1].slice(6))
	}));
}

describe('V3-12 受信身份、运行数据与 Trace', function() {
	this.timeout(10000);
	let cwd, tmp, app, http, traces, calls, auth, plans, denied, logs, observations;
	const endpoint = '/api/ai/agent/run';
	const secret = /private-|owner|scope|inputSchema|observation|toolCallId|callerId/;
	const body = { agent: 'root', input: 'private-input', context: { callerId: 'forged' }, scope: 'forged' };
	const get = (url, who = 'one') => http.get('/api/ai/' + url).set('Cookie', 'session=' + who);
	const post = (data = body, who = 'one', stream = false) =>
		http.post(endpoint + (stream ? '/stream' : '')).set('Cookie', 'session=' + who).send(data);
	const authz = async req => {
		const id = req.callerId;
		if (!id) return null;
		if (id === 'broken') throw Error('private-auth');
		return {
			scope: 'private-' + id, context: { callerId: id },
			async authorize(action) {
				auth.push(action);
				if (id === 'invalid') return 'true';
				if (id === 'throw') throw Error('private-auth');
				return !denied.has(action.type) && action.agent !== 'hidden' && action.name !== 'hidden';
			},
			present(output) {
				if (id === 'unsafe') throw Error('private-present');
				return output === 'private-answer' ? 'public' : 'filtered';
			}
		};
	};

	class Model {
		async chat(messages, options) {
			plans.push({ messages, options });
			const last = messages.at(-1);
			if (last.role === 'tool') {
				observations.push(last.content);
				return { role: 'assistant', content: 'private-answer' };
			}
			if (last.content === 'fail') throw Error('private-model');
			if (last.content === 'wait') {
				await new Promise(resolve => options.signal.addEventListener('abort', resolve, { once: true }));
				return { role: 'assistant', content: 'unused' };
			}
			const sub = messages[0].content === 'private-child';
			const name = sub ? 'read' : last.content === 'delegate' ? 'invoke_agent' : last.content === 'tool' ? 'lookup' : 'read';
			const args = { agent: 'child', input: 'private-child-input', callerId: 'forged', fail: last.content === 'error' };
			return { role: 'assistant', content: '', tool_calls: [{
				id: 'private-call', type: 'function', function: { name, arguments: JSON.stringify(args) }
			}] };
		}
	}

	beforeEach(async () => {
		cwd = process.cwd();
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-access-'));
		process.chdir(tmp);
		for (const dir of ['config', 'dist/skills', 'dist/agents']) fs.mkdirSync(dir, { recursive: true });
		calls = []; auth = []; plans = []; logs = []; observations = []; denied = new Set();
		fixture('config/config.default.js', { ai: { access: authz, llm: { default: 'local', models: { local: { use: Model } } } } });
		fixture('config/config.local.js', {});
		for (const name of ['root', 'child', 'hidden']) fixture('dist/agents/' + name + '.agent.js', {
			name, skills: ['read'], tools: ['invoke_agent', 'lookup'], prompt: 'private-' + name
		});
		fixture('dist/skills/read.skill.js', {
			name: 'read', description: 'private-description', inputSchema: { type: 'object' },
			async execute(args, ctx) {
				calls.push([ctx.agentName, ctx.context.callerId]);
				if (args.fail) throw Error('private-skill');
				return { value: 'private-skill-data' };
			}
		});
		app = await NestFactory.create(AppModule.register(), { logger: false, abortOnError: false });
		app.use((req, res, next) => {
			const who = (req.headers.cookie || '').split('=')[1];
			if (['one', 'two', 'invalid', 'throw', 'broken', 'unsafe'].includes(who)) req.callerId = who;
			next();
		});
		// 同一用例的 HTTP、SSE 和断连请求共用监听，避免逐请求启停临时服务。
		await app.listen(0, '127.0.0.1');
		for (const name of ['lookup', 'hidden']) app.get(ToolRegistryService).register({
			name, description: 'private-description', inputSchema: { type: 'object' },
			async execute() { calls.push(['tool']); throw Error('private-tool'); }
		});
		traces = app.get(TraceService);
		http = request(app.getHttpServer());
	});

	afterEach(async () => {
		try { if (app) await app.close(); } finally {
			process.chdir(cwd);
			fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
		}
	});

	it('原签名 Guard 仍生效，日志无签名。策略缺失、拒绝、抛错或伪造身份均无业务副作用', async () => {
		const guard = new ApiSignGuard(app.get(ConfigService), { logger: { info: data => logs.push(data) } });
		assert.throws(() => guard.canActivate({ switchToHttp: () => ({
			getRequest: () => ({ path: endpoint, headers: {}, method: 'POST' })
		}) }), err => err.getResponse().code === 445);
		assert.doesNotMatch(JSON.stringify(logs), /signature|[a-f0-9]{32}/);
		for (const who of ['missing', 'invalid', 'throw', 'broken']) {
			const response = await post(body, who);
			assert.equal(response.body.code, 40301);
			assert.doesNotMatch(response.text, secret);
			const stream = await post(body, who, true);
			assert.deepEqual(events(stream), [{ event: 'done', data: response.body }]);
		}
		denied.add('run');
		assert.equal((await post()).body.code, 40301);
		const config = app.get(ConfigService);
		config.get('ai').access = undefined;
		config.isLocal = () => false;
		assert.equal((await post()).body.code, 40301);
		config.isLocal = () => true;
		assert.equal((await post({ ...body, threadId: 'claimed' })).body.code, 40301);
		assert.deepEqual(plans, []);
		assert.deepEqual(calls, []);
		assert.deepEqual(fs.readdirSync('.elpis/memory'), []);
		assert.deepEqual(fs.readdirSync('.elpis/trace'), []);
	});

	it('列表最少字段，普通和流式只返回公开投影，服务端仍有原始复验依据', async () => {
		assert.deepEqual((await get('agent/list')).body.data, [{ name: 'child' }, { name: 'root' }]);
		const tools = await get('tool/list');
		assert.ok(tools.body.data.some(row => row.name === 'lookup'));
		assert.doesNotMatch(tools.text, /hidden|private-|inputSchema/);
		assert.equal((await get('agent/list', 'missing')).body.code, 40301);
		const [ordinary, stream] = await Promise.all([post(), post(body, 'two', true)]);
		assert.doesNotMatch(ordinary.text + stream.text, secret);
		const frames = events(stream);
		assert.equal(frames.at(-1).event, 'done');
		assert.deepEqual(frames.filter(e => e.event === 'delta').map(e => e.data.content), ['public']);
		assert.equal(ordinary.body.data.output, 'public');
		assert.equal(stepsSucceeded(ordinary.body.data.steps, ['read']), true);
		assert.equal(frames.at(-1).data.data.output, 'public');
		assert.deepEqual(frames.filter(e => e.event === 'step').map(e => e.data), frames.at(-1).data.data.steps);
		assert.deepEqual(calls.sort(), [['root', 'one'], ['root', 'two']]);
		const { runId } = ordinary.body.data;
		await traces.flush(runId);
		const raw = await traces.load(runId);
		assert.equal(raw.input, 'private-input');
		assert.equal(raw.output, 'private-answer');
		assert.doesNotMatch(JSON.stringify(raw), /private-one|private-root/);
		const own = await get('trace/' + runId);
		assert.equal(own.body.data.runId, runId);
		assert.doesNotMatch(own.text, secret);
		assert.equal(own.body.metadata.trace.persistence, 'saved');
		assert.equal((await get('trace/' + runId, 'two')).body.code, 40401);
		assert.equal((await get('trace/' + runId, 'missing')).body.code, 40401);
		denied.add('trace');
		let reads = 0;
		traces.load = async () => { reads++; return raw; };
		assert.equal((await get('trace/' + runId)).body.code, 40401);
		assert.equal(reads, 0);
	});

	it('同名外部线程在用户及 Agent 间隔离，自己的会话仍可跨普通和流式续写', async () => {
		const first = { agent: 'root', input: 'private-first', threadId: 'same/thread' };
		const response = await post(first);
		assert.equal(response.body.success, true, 'HTTP ' + response.status + ', code ' + response.body.code);
		assert.equal(response.body.data.threadId, first.threadId);
		const address = app.getHttpServer().address();
		assert.equal(address?.address, '127.0.0.1');
		const next = { ...first, input: 'again' };
		await post(next, 'two');
		assert.doesNotMatch(JSON.stringify(plans.at(-2)), /private-first/);
		await post({ ...next, agent: 'child' });
		assert.doesNotMatch(JSON.stringify(plans.at(-2)), /private-first/);
		const stream = await post(next, 'one', true);
		assert.equal(events(stream).at(-1).data.data.threadId, first.threadId);
		assert.deepEqual(app.getHttpServer().address(), address);
		assert.match(JSON.stringify(plans.at(-2)), /private-first/);
		assert.equal(fs.readdirSync('.elpis/memory').length, 3);
	});

	it('委派逐级核准并继承身份。拒绝时不创建子运行，不得借模型提议越过动作授权', async () => {
		const data = { ...body, input: 'delegate' };
		const stream = await post(data, 'one', true);
		assert.doesNotMatch(stream.text, secret);
		const result = events(stream).at(-1).data.data;
		const child = result.steps.find(step => step.type === 'delegation');
		assert.equal(child.status, 'done');
		assert.deepEqual(calls, [['child', 'one']]);
		const own = await get('trace/' + child.childRunId);
		assert.equal(own.body.success, true);
		assert.doesNotMatch(own.text, secret);
		assert.equal((await get('trace/' + child.childRunId, 'two')).body.code, 40401);
		denied.add('delegate');
		const rejected = await post(data);
		assert.ok(!rejected.body.data.steps.some(step => step.type === 'delegation'));
		assert.ok(auth.some(a => a.type === 'delegate' && a.agent === 'child'));
		denied.add('skill');
		denied.add('tool');
		for (const input of ['tool', 'read']) {
			const replay = await post({ ...body, input });
			assert.ok(replay.body.data.steps.some(step => step.type === 'guardrail'));
			assert.equal(plans.at(-2).options.tools, undefined);
		}
		assert.deepEqual(calls, [['child', 'one']]);
	});

	for (const stream of [false, true]) {
		it(`客户端断开 ${stream ? 'SSE' : 'HTTP'} 时取消对应运行并保存，记忆不追加回答`, async () => {
			const pending = post({ agent: 'root', input: 'wait' }, 'one', stream);
			pending.end(() => {});
			for (let n = 0; n < 200 && !plans.length; n++) await delay(5);
			assert.equal(plans.length, 1);
			const [id] = traces.activeRuns.keys();
			pending.abort();
			for (let n = 0; n < 200 && traces.status(id)?.execution === 'running'; n++) await delay(5);
			assert.ok(plans[0].options.signal.aborted);
			assert.deepEqual(await traces.flush(id), { execution: 'cancelled', persistence: 'saved' });
			assert.equal((await traces.load(id)).output, 'Run aborted.');
			assert.deepEqual(fs.readdirSync('.elpis/memory'), []);
		});
	}

	it('限制原始异常、投影错误和旧 Trace，禁止用不同 ID 读取不匹配的记录', async () => {
		for (const input of ['error', 'tool', 'fail']) {
			const ordinary = await post({ ...body, input });
			const stream = await post({ ...body, input }, 'two', true);
			assert.doesNotMatch(ordinary.text + stream.text, secret);
			assert.equal(events(stream).at(-1).event, 'done');
			if (input === 'fail') assert.equal(ordinary.body.code, 50000);
		}
		assert.doesNotMatch(JSON.stringify(observations), /private-(skill|tool)/);
		const stream = await post(body, 'unsafe', true);
		assert.doesNotMatch(stream.text, secret);
		assert.ok(!events(stream).some(e => e.event === 'delta'));
		assert.equal(events(stream).at(-1).data.code, 50000);
		const legacy = { runId: 'legacy', steps: [], input: 'private-old' };
		fs.writeFileSync('.elpis/trace/legacy.json', JSON.stringify(legacy));
		assert.deepEqual(await traces.load('legacy'), legacy);
		assert.equal((await get('trace/legacy')).body.code, 40401);
		const { runId } = (await post()).body.data;
		await traces.flush(runId);
		fs.copyFileSync('.elpis/trace/' + runId + '.json', '.elpis/trace/wrong.json');
		assert.equal((await get('trace/wrong')).body.code, 40401);
	});
});
