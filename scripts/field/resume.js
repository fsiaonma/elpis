// 业务函数来自指定提交的编译产物。模拟登录、模型传输和数据，HTTP、Vue 及 Elpis 调度实际执行。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { setTimeout: delay } = require('node:timers/promises');
const { Controller, Get, Module, Req, ForbiddenException, NotFoundException } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const request = require('supertest');
const { createSSRApp, h } = require('vue');
const { renderToString } = require('vue/server-renderer');
const check = require('./checks');

const project = 'project-query';
const profile = 'read_resume_brief';
const user = 'member';

// 只替换模型传输，特意在工具失败时也说完成。
class Planner {
	async chat(messages) {
		const last = messages.at(-1);
		if (last.role === 'tool') return { role: 'assistant', content: '完成' };
		const { name, input } = JSON.parse(last.content);
		return { role: 'assistant', content: '', tool_calls: [
			{ id: 'read', type: 'function', function: { name, arguments: JSON.stringify(input) } }
		] };
	}
}

// Trace 异步提交。只读取对应运行已完成的文件，缺少记录时不能用内存步骤代替。
async function finalTrace({ runId, output }) {
	const file = 'traces/' + runId + '.json';
	const deadline = Date.now() + 3000;
	while (Date.now() < deadline) {
		if (fs.existsSync(file)) {
			const trace = JSON.parse(fs.readFileSync(file, 'utf8'));
			if (trace.runId === runId && trace.output === output && typeof output === 'string') return trace;
		}
		await delay(10);
	}
	throw new Error('Trace not finalized');
}

async function httpServer(invoke) {
	class Summary {
		get(req) {
			return invoke(req.params.key, req.headers.cookie === 'session=valid' ? user : 'guest');
		}
	}
	Controller('summary')(Summary);
	Get(':key')(Summary.prototype, 'get', Object.getOwnPropertyDescriptor(Summary.prototype, 'get'));
	Req()(Summary.prototype, 'get', 0);
	class App {}
	Module({ controllers: [Summary] })(App);
	const app = await NestFactory.create(App, { logger: false, abortOnError: false });
	// 生命周期覆盖整次对照。Supertest 不再为每个请求启停临时监听。
	await app.listen(0, '127.0.0.1');
	return app;
}

async function exercise({ api, core, subject, call, session, progress }) {
	let reads = 0;
	let enabled = false;
	const handlers = {
		parse: key => key,
		authorize: (key, caller) => caller === user,
		async execute(key) {
			reads++;
			try {
				return await subject.execute({ projKey: key }, {});
			} catch (error) {
				if (error.message === '项目不存在: ' + key) return undefined;
				throw error;
			}
		},
		present(row) {
			const { key, modelKey, name, desc, homePage } = row;
			return enabled ? { key, modelKey, name, desc, homePage } : { key, modelKey, name, desc };
		}
	};
	const binding = core && api.bindCapability(api.loadCapabilityDefinition('project.query'), handlers);
	async function invoke(key, caller) {
		if (binding) {
			try {
				return await binding.invoke(key, caller);
			} catch (error) {
				if (error.code === 'CAPABILITY_FORBIDDEN') throw new ForbiddenException();
				if (error.code === 'CAPABILITY_NO_RESULT') throw new NotFoundException();
				throw error;
			}
		}
		if (!handlers.authorize(key, caller)) throw new ForbiddenException();
		const row = await handlers.execute(key);
		if (!row) throw new NotFoundException();
		return handlers.present(row);
	}
	// 只记录固定阶段名和数字状态。不能把 URL、会话、请求体或异常带入报告。
	progress.phase = 'listen';
	const app = await httpServer(invoke);
	try {
		const http = request(app.getHttpServer());
		const get = async (phase, key, member = false) => {
			progress.phase = phase;
			delete progress.status;
			const query = http.get('/summary/' + key).timeout({ response: 5000, deadline: 10000 });
			if (member) query.set('Cookie', 'session=valid');
			const response = await query;
			progress.status = response.status;
			return response;
		};
		const ask = (key, caller) => call(project, { projKey: key, userId: user }, { query: k => invoke(k, caller) });
		const refused = await get('http-denied', 'demo?userId=member');
		progress.phase = 'skill-denied';
		const guest = await ask('demo', 'guest');
		check.denied({ status: refused.status, success: guest.success, reads });
		assert.equal(guest.called, true);
		assert.equal((await get('http-missing', 'absent', true)).status, 404);
		progress.phase = 'skill-missing';
		assert.equal((await ask('absent', user)).success, false);
		for (enabled of [false, true]) {
			const res = await get(enabled ? 'http-after' : 'http-before', 'demo', true);
			assert.equal(res.status, 200);
			progress.phase = enabled ? 'summary-after' : 'summary-before';
			const step = await ask('demo', user);
			assert.ok(step.called && step.success);
			const page = createSSRApp({ render: () => h('pre', JSON.stringify(res.body)) });
			const rendered = (await renderToString(page)).slice(5, -6).replaceAll('&quot;', '"');
			check.summary({ http: res.body, rendered, skill: step.result }, enabled);
		}
		progress.phase = 'close';
	} finally {
		await app.close();
	}
	progress.phase = 'brief';
	const input = { resumeId: 'sample' };
	const before = await call(profile, input, {});
	session.rememberResume('sample', {
		basic: { name: 'Sample', private: 'excluded' }, education: [{ degree: 'BS' }],
		experience: [{ company: 'Example', highlights: ['Example work'] }], skills: ['TS']
	});
	check.brief(before, await call(profile, input, {}));
	return { fields: [4, 5], deniedReads: 0, brief: ['failed', 'succeeded'] };
}

async function resume({ api, load, core, harness, progress = {} }) {
	progress.phase = 'prepare';
	const session = load('./dist/modules/resume/analysis-session');
	const brief = load('./dist/skills/read-resume-brief.skill').default;
	const query = { name: project, execute: (input, ctx) => ctx.context.query(input.projKey) };
	const assistant = load('./dist/agents/project-assistant.agent').default;
	const analyst = load('./dist/agents/profile-analyst.agent').default;
	assert.ok(assistant.skills.includes(project) && analyst.skills.includes(profile));
	if (!api) {
		// 普通 Nest 对照使用相同的业务契约和会话函数，不加载 Elpis 或模型。
		const skills = new Map([[profile, brief]]);
		async function call(name, input, context) {
			const skill = skills.get(name);
			if (!skill) return { called: false, success: false };
			try {
				return { called: true, success: true, result: await skill.execute(input, { context }), answer: '完成' };
			} catch {
				return { called: true, success: false, answer: '完成' };
			}
		}
		assert.equal((await call(project)).called, false);
		skills.set(project, query);
		const subject = { execute: async ({ projKey }) => projKey !== 'demo' ? undefined : ({
			key: 'demo', modelKey: 'local', name: 'Demo', desc: 'Public', homePage: '/home', menu: [], private: 'excluded'
		}) };
		return exercise({ subject, call, session, progress });
	}

	fs.mkdirSync('model/local/project', { recursive: true });
	fs.writeFileSync('model/local/model.js', "module.exports = {menu:[{key:'home'}],private:'excluded'}");
	fs.writeFileSync('model/local/project/demo.js', "module.exports = {name:'Demo',desc:'Public',homePage:'/home'}");
	const subject = load('./dist/original/project-query.skill').default;
	Object.assign(query, { description: subject.description, inputSchema: subject.inputSchema });
	const definitions = core ? load('./elpis.capabilities.json') : [];
	if (harness) {
		for (const skill of [query, brief]) {
			const definition = definitions.find(item => item.skills.includes(skill.name));
			skill.capability = { definition, revision: 'studio-f55bd6f' };
		}
	}
	fs.mkdirSync('config');
	fs.writeFileSync('config/config.default.js', 'module.exports = {};');
	fs.writeFileSync('config/config.local.js', 'module.exports = {};');
	load('./config/config.default.js').ai = {
		llm: { default: 'qwen', models: { qwen: { use: Planner } } }, store: { trace: 'traces' }
	};
	fs.mkdirSync('dist/jobs');
	fs.writeFileSync('dist/jobs/probe.job.js', "module.exports = {name:'probe',run: ctx => ctx.input(ctx)};");
	const job = input => api.jobStart('probe', { input, timeoutMs: 30000 });
	function inspect(ctx, expected) {
		if (!core) return;
		const view = api.queryCapability('project.query', definitions, ctx);
		assert.deepEqual(view.bindings[0].agents, [assistant.name]);
		assert.equal(view.bindings[0].registration, expected);
	}
	async function run(ctx, name, input, context) {
		const agent = name === project ? assistant : analyst;
		const runtime = ctx.get(api.LangGraphOrchestratorService);
		const result = await runtime.run(agent.name, JSON.stringify({ name, input }), { context });
		const called = api.stepsCalled(result.steps, [name]);
		const success = api.stepsSucceeded(result.steps, [name]);
		const step = result.steps.find(s => s.type === 'skill' && s.name === name);
		if (harness && called) {
			const trace = await finalTrace(result);
			const id = name === project ? 'project.query' : 'resume.brief';
			const { attempts } = api.observeCapabilityRun(trace, id);
			assert.equal(attempts.length, 1);
			assert.equal(attempts[0].status, success ? 'succeeded' : 'failed');
			assert.equal(attempts[0].revision, 'studio-f55bd6f');
			assert.equal(api.runAssertions(trace, { stepsSucceeded: [name] }).pass, success);
		}
		return { called, success, answer: result.output, ...(success ? { result: step.result } : {}) };
	}
	progress.phase = 'unregistered';
	await job(async ctx => {
		inspect(ctx, 'missing');
		const missing = await run(ctx, project, { projKey: 'demo' }, {});
		assert.equal(missing.called, false);
		assert.equal(missing.success, false);
	});
	// 用应用已有的业务实现替换分派入口，权限和投影与 HTTP 共用。
	fs.writeFileSync('dist/skills/project-query.skill.js', 'module.exports = {};');
	Object.assign(load('./dist/skills/project-query.skill'), query);
	progress.phase = 'registered';
	return job(async ctx => {
		inspect(ctx, 'registered');
		const data = await exercise({ api, core, subject, session, progress, call: (...args) => run(ctx, ...args) });
		return { ...data, bindingChecked: core, traceChecked: harness };
	});
}

module.exports = Object.assign(resume, { Planner, httpServer });
