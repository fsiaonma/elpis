const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const request = require('supertest');
const { randomUUID } = require('node:crypto');
const { NestFactory } = require('@nestjs/core');
const {
	ProjectService, LangGraphOrchestratorService, queryCapability, queryCapabilityImpact, stepsCalled, stepsSucceeded
} = require('@fsiaonma/elpis/nest');
const { AppModule } = require('../../dist/app.module');
const { TraceService } = require('../../dist/ai/trace/trace.service');

const agent = 'project-assistant';
const skill = 'project-query';
const expected = { key: 'demo', modelKey: 'local', name: 'Demo', desc: 'Public' };
const longSummary = { ...expected, key: 'long', desc: '公开项目摘要'.repeat(20) };
const root = path.resolve(__dirname, '../..');

describe('V3-02 公开项目查询', function() {
	this.timeout(15000);
	let tmp, dir, app, runtime, query, http, config, originalCwd, instance;
	const reads = [];
	const checks = [];
	const observations = [];

	// 只替代模型传输，刻意在失败时仍回答成功。
	class Planner {
		async chat(messages) {
			const last = messages.at(-1);
			if (last.role === 'tool') {
				observations.push(JSON.parse(last.content));
				return { role: 'assistant', content: '查到了' };
			}
			return { role: 'assistant', content: '', tool_calls: [{
				id: 'read', type: 'function', function: { name: skill, arguments: last.content }
			}] };
		}
	}

	before(() => {
		originalCwd = process.cwd();
		assert.equal(typeof ProjectService, 'function', 'ProjectService 应通过包入口提供给应用');
		tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-project-query-'));
		dir = path.join(tmp, 'consumer');
		const source = path.join(root, 'examples/project-query');
		fs.cpSync(path.join(source, 'app'), path.join(dir, 'app'), { recursive: true });
		fs.copyFileSync(path.join(root, 'elpis.capabilities.json'), path.join(dir, 'elpis.capabilities.json'));
		fs.copyFileSync(path.join(source, 'tsconfig.json'), path.join(dir, 'tsconfig.json'));
		fs.symlinkSync(path.join(root, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
		fs.mkdirSync(path.join(dir, 'node_modules/@fsiaonma'), { recursive: true });
		fs.symlinkSync(root, path.join(dir, 'node_modules/@fsiaonma/elpis'), 'junction');
		execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', dir], { stdio: 'inherit' });
		process.chdir(dir);
		fs.mkdirSync('model/local/project', { recursive: true });
		fs.writeFileSync('model/local/model.js', "module.exports = { menu: [{key:'home'}], private: 'private-record' };");
		fs.writeFileSync('model/local/project/demo.js', "module.exports = { name: 'Demo', desc: 'Public', homePage: '/home' };");
		fs.mkdirSync('config');
		fs.writeFileSync('config/config.local.js', 'module.exports = {};');
		fs.writeFileSync('config/config.default.js', 'module.exports = {};');
		config = require(path.join(dir, 'config/config.default.js'));
		config.ai = { llm: { default: 'local', models: { local: { use: Planner } } } };
	});

	beforeEach(() => {
		reads.length = checks.length = observations.length = 0;
		config.projectQuery = {
			async canRead(userId, key) {
				checks.push([userId, key]);
				await delay(1);
				return userId === 'member' && key !== 'blocked';
			}
		};
	});

	async function start() {
		app = await NestFactory.create(AppModule.register(), { abortOnError: false, logger: false });
		// 隔离测试替代应用现有的登录中间件，身份与业务请求参数分开。
		const id = randomUUID();
		instance = id;
		app.use((req, res, next) => {
			res.setHeader('X-Elpis-Test-Instance', id);
			if (req.headers.cookie === 'session=valid') req.userId = 'member';
			if (req.headers.cookie === 'session=limited') req.userId = 'other';
			next();
		});
		// 固定回环地址，先监听再交给 Supertest，避免每个请求分别启停服务。
		await app.listen(0, '127.0.0.1');
		http = request(app.getHttpServer());
		runtime = app.get(LangGraphOrchestratorService);
		const { ProjectQuery } = require(path.join(dir, 'dist/modules/project-query/project-query.module.js'));
		query = app.get(ProjectQuery);
		const projects = app.get(ProjectService);
		const get = projects.get.bind(projects);
		projects.get = key => {
			reads.push(key);
			if (key === 'broken') throw Error('private-exception');
			if (key === 'mismatch') return expected;
			if (key === 'nested') return { key, name: { data: 'private-record' } };
			if (key === 'long') return { ...longSummary, private: 'private-record' };
			return get(key);
		};
	}

	afterEach(async () => {
		if (app) await app.close();
		app = null;
	});
	after(() => {
		process.chdir(originalCwd);
		if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
	});

	async function ordinary(key, session = 'valid') {
		const response = await http.get('/api/project-summary').expect('X-Elpis-Test-Instance', instance).set('Cookie', 'session=' + session)
			.query({ proj_key: key, userId: 'member', admin: true }).expect(200);
		return response.body;
	}

	async function run(key, user = 'member', stream = false) {
		const input = JSON.stringify({ projKey: key, userId: 'member', admin: true });
		const options = { context: query.agentContext(user) };
		let result;
		if (stream) {
			for await (const event of runtime.streamRun(agent, input, options)) {
				if (event.event === 'done') result = event.data;
			}
		} else result = await runtime.run(agent, input, options);
		const traces = app.get(TraceService);
		for (let i = 0; i < 100 && traces.activeRuns.has(result.runId); i++) await delay(5);
		const saved = JSON.parse(fs.readFileSync(path.join('.elpis/trace', result.runId + '.json'), 'utf8'));
		const execution = result.steps.find(s => s.type === 'skill' && s.name === skill);
		assert.ok(execution);
		assert.deepEqual(saved.steps, JSON.parse(JSON.stringify(result.steps)));
		assert.doesNotMatch(JSON.stringify([saved, result, observations]), /private-record|private-exception|queryProject/);
		return { result, execution };
	}

	it('只装配普通入口，移除业务 Agent、Skill 和模型配置后仍可查询', async () => {
		const ai = config.ai;
		delete config.ai;
		fs.renameSync('dist/agents', 'agents');
		fs.renameSync('dist/skills', 'skills');
		try {
			await start();
			const view = queryCapability('project.query', [query.capability.definition], app);
			assert.deepEqual(view.bindings[0].agents, []);
			assert.equal(view.bindings[0].registration, 'missing');
			assert.deepEqual((await ordinary('demo')).data, expected);
			assert.deepEqual(reads, ['demo']);
		} finally {
			config.ai = ai;
			fs.renameSync('agents', 'dist/agents');
			fs.renameSync('skills', 'dist/skills');
		}
	});

	it('V3-04 真实装配只移除 Skill，按名称引用仍在，影响查询无授权、读库或模型调用', async () => {
		fs.renameSync('dist/skills', 'skills');
		try {
			await start();
			const { view } = queryCapabilityImpact('调整项目摘要的首页字段', [query.capability.definition], app);
			assert.deepEqual(view.bindings[0].agents, [agent]);
			assert.equal(view.bindings[0].registration, 'missing');
			assert.deepEqual([checks, reads, observations], [[], [], []]);
		} finally {
			fs.renameSync('skills', 'dist/skills');
		}
	});

	for (const includeHomePage of [false, true]) {
		it('同一处字段规则控制 HTTP、注册的 Skill 和模型回填，首页字段 ' + includeHomePage, async () => {
			config.projectQuery.includeHomePage = includeHomePage;
			await start();
			const view = queryCapability('project.query', [query.capability.definition], app);
			assert.deepEqual(view.bindings[0].agents, [agent]);
			assert.equal(view.bindings[0].registration, 'registered');
			assert.deepEqual(queryCapabilityImpact(view.id, [query.capability.definition], app).view, view);
			assert.ok(view.verify.includes('project-query.test.js'));
			assert.deepEqual([checks, reads], [[], []]);
			const target = includeHomePage ? { ...expected, homePage: '/home' } : expected;
			assert.deepEqual(await ordinary('demo'), { success: true, data: target, metadata: {} });
			assert.deepEqual(observations, []);
			const { result, execution } = await run('demo', 'member', includeHomePage);
			assert.equal(stepsSucceeded(result.steps, [skill]), true);
			assert.deepEqual(execution.result, target);
			assert.deepEqual(observations, [{ ok: true, result: target }]);
			assert.deepEqual(checks, [['member', 'demo'], ['member', 'demo']]);
			assert.deepEqual(reads, ['demo', 'demo']);
		});
	}

	it('较长的公开描述在两个入口、步骤和模型回填中保持一致', async () => {
		await start();
		assert.deepEqual((await ordinary('long')).data, longSummary);
		assert.deepEqual((await run('long')).execution.result, longSummary);
		assert.deepEqual(observations, [{ ok: true, result: longSummary }]);
	});

	it('策略异常只返回拒绝信号，不读取业务数据', async () => {
		config.projectQuery.canRead = async () => { throw Error('private-exception'); };
		await start();
		assert.equal((await ordinary('demo')).message, 'CAPABILITY_FORBIDDEN');
		assert.equal((await run('demo')).execution.error.message, 'CAPABILITY_FORBIDDEN');
		assert.deepEqual(reads, []);
	});

	for (const [key, user, session, code, businessCode, count] of [
		['demo', 'other', 'limited', 'CAPABILITY_FORBIDDEN', 40301, 0],
		['blocked', 'member', 'valid', 'CAPABILITY_FORBIDDEN', 40301, 0],
		['demo', null, 'none', 'CAPABILITY_FORBIDDEN', 40301, 0],
		[' ', 'member', 'valid', 'CAPABILITY_INVALID_INPUT', 442, 0],
		['absent', 'member', 'valid', 'CAPABILITY_NO_RESULT', 40401, 2],
		['mismatch', 'member', 'valid', 'CAPABILITY_NO_RESULT', 40401, 2],
		['broken', 'member', 'valid', 'CAPABILITY_FAILED', 50000, 2],
		['nested', 'member', 'valid', 'CAPABILITY_FAILED', 50000, 2]
	]) {
		it([key, user, code].join(' / ') + '，伪造身份和成功文本都不能改变结果', async () => {
			await start();
			const response = await ordinary(key, session);
			assert.deepEqual(response, { success: false, message: code, code: businessCode });
			const { result, execution } = await run(key, user);
			assert.equal(result.output, '查到了');
			assert.equal(stepsCalled(result.steps, [skill]), true);
			assert.equal(stepsSucceeded(result.steps, [skill]), false);
			assert.deepEqual(execution.error, { code: 'SKILL_ERROR', message: code });
			assert.deepEqual(observations, [{ ok: false, error: execution.error }]);
			assert.equal(reads.length, count);
		});
	}

	it('缺少应用策略时，两路均拒绝访问。旧详情菜单保持可用', async () => {
		delete config.projectQuery;
		await start();
		assert.equal((await ordinary('demo')).message, 'CAPABILITY_FORBIDDEN');
		assert.equal((await run('demo')).execution.error.message, 'CAPABILITY_FORBIDDEN');
		assert.deepEqual(reads, []);
		const old = await http.get('/api/project?proj_key=demo').expect('X-Elpis-Test-Instance', instance).expect(200);
		assert.deepEqual(old.body.data.menu, [{ key: 'home' }]);
	});

	it('业务夹具在请求前独占回环监听，同一应用复用并释放端口', async () => {
		await start();
		const server = app.getHttpServer();
		const address = server.address();
		assert.equal(address?.address, '127.0.0.1');
		for (let i = 0; i < 2; i++) {
			assert.deepEqual((await ordinary('demo')).data, expected);
			assert.deepEqual(server.address(), address);
		}
		await app.close();
		app = null;
		assert.equal(server.address(), null);
	});

	it('通用 Agent HTTP 不能通过请求体传入服务端权限', async () => {
		await start();
		const response = await http.post('/api/ai/agent/run').send({
			agent, input: '{"projKey":"demo"}', context: { userId: 'member', queryProject: true }
		}).expect('X-Elpis-Test-Instance', instance).expect(201);
		const step = response.body.data.steps.find(s => s.type === 'skill');
		assert.equal(step.error.message, 'CAPABILITY_FORBIDDEN');
		assert.deepEqual(reads, []);
	});

	it('并发 run 与 streamRun 隔离身份，拒绝的调用没有读取数据', async () => {
		await start();
		const [yes, no] = await Promise.all([run('demo'), run('demo', 'other', true)]);
		assert.deepEqual(yes.execution.result, expected);
		assert.equal(no.execution.error.message, 'CAPABILITY_FORBIDDEN');
		assert.deepEqual(reads, ['demo']);
	});
});
