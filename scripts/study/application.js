// 每个交付在独立临时目录和新进程重放。只装配受信夹具，不导入候选代码。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { isDeepStrictEqual: equal } = require('node:util');
const { Planner, httpServer } = require('../field/resume');
const { summary } = require('../field/checks');
const { tasks, filesFor } = require('./tasks');
const { cases, grade } = require('./judge');
const { ForbiddenException, NotFoundException } = require('@nestjs/common');
const request = require('supertest');
const { createSSRApp, h } = require('vue');
const { renderToString } = require('vue/server-renderer');

const project = 'project-query', profile = 'read_resume_brief';
const { task, group, results, patch, legacy } = JSON.parse(fs.readFileSync('fixture.json'));
const core = ['core', 'harness'].includes(group);
const harness = group === 'harness';
const api = group === 'nest-vue' ? null : require(core ? '@fsiaonma/elpis' : legacy);
const facts = {};
const { id, purpose, contract, skills = [] } = tasks[task];
const definition = { id, purpose, contract, skills, implementation: 'src/service.js#solve' };

function prepare() {
	if (api) assert.equal(typeof api.bindCapability === 'function', core);
	if (!core) return;
	fs.mkdirSync('src');
	for (const [name, body] of Object.entries(filesFor(task))) fs.writeFileSync(name, body);
	if (harness) definition.analysis = { sources: ['src'] };
	const manifest = JSON.stringify([definition]);
	fs.writeFileSync('elpis.capabilities.json', manifest);
	facts.definition = api.loadCapabilityDefinition(id);
	if (!harness) return;
	function snapshot() {
		fs.writeFileSync('elpis.impact.json', JSON.stringify(api.generateCapabilitySnapshot()));
	}
	const inspect = () => api.queryCapabilityImpact(id, [definition], undefined, { strict: true }).impact;
	snapshot();
	const impact = inspect();
	assert.equal(impact.state, 'matched');
	facts.direct = impact.imports.map(edge => edge.from).sort();
	assert.deepEqual(facts.direct, tasks[task].callers.map(name => 'src/' + name + '.js').sort());
	if (task === 'C') {
		fs.writeFileSync('src/new.js', "export {solve} from './service.js';");
		assert.equal(inspect().state, 'stale');
		snapshot();
		assert.ok(inspect().imports.some(edge => edge.from === 'src/new.js'));
	}
}

function lookup(index) {
	const item = results[index];
	if (item.threw || !Object.hasOwn(item, 'value')) throw new Error('Unavailable');
	return item.value;
}

async function runA(call) {
	const row = { key: 'demo', modelKey: 'local', name: 'Demo', desc: 'Public', homePage: '/home', menu: ['old'], internal: 'secret' };
	let base = 0, reads = 0, leak = false;
	function policy(key, actor) {
		return lookup(key === 'absent' ? 8 : base + Number(actor === 'member'));
	}
	const handlers = {
		parse: key => key,
		authorize: (key, actor) => policy(key, actor)?.allow === true,
		execute: (key, actor) => {
			reads++;
			return key === 'demo' ? { data: row, fields: policy(key, actor).fields } : undefined;
		},
		present({ data, fields }) {
			if (!Array.isArray(fields) || !fields.every(k => typeof k === 'string')) throw new Error('Invalid fields');
			if (fields.some(k => !['key', 'name', 'modelKey', 'desc', ...(base === 2 ? ['homePage'] : [])].includes(k))) leak = true;
			return Object.fromEntries(fields.filter(k => Object.hasOwn(data, k)).map(k => [k, data[k]]));
		}
	};
	const binding = core && api.bindCapability(definition, handlers);
	async function invoke(key, actor) {
		try {
			if (binding) return await binding.invoke(key, actor);
			if (!handlers.authorize(key, actor)) throw new ForbiddenException();
			const item = handlers.execute(key, actor);
			if (!item) throw new NotFoundException();
			return handlers.present(item);
		} catch (e) {
			if (e.code === 'CAPABILITY_FORBIDDEN') throw new ForbiddenException();
			if (e.code === 'CAPABILITY_NO_RESULT') throw new NotFoundException();
			throw e;
		}
	}
	const app = await httpServer(invoke);
	try {
		const get = key => request(app.getHttpServer()).get('/summary/' + key);
		const ask = (key, actor) => call(project, { key, actor: 'member', showHome: true }, { run: input => invoke(input.key, actor) });
		const data = { defaults: true, denied: true, reads: 0 };
		for (base of [0, 2, 4, 6]) {
			const before = reads;
			const deny = await get('demo?actor=member&showHome=true');
			const refused = await ask('demo', 'guest');
			data.reads += reads - before;
			if (deny.status !== 403 || !refused.called || refused.success) data.denied = false;
			const http = await get('demo').set('Cookie', 'session=valid');
			const step = await ask('demo', 'member');
			const page = createSSRApp({ render: () => h('pre', JSON.stringify(http.body)) });
			const rendered = (await renderToString(page)).slice(5, -6).replaceAll('&quot;', '"');
			let ok = http.status === 200 && step.called && step.success;
			try { summary({ http: http.body, skill: step.result, rendered }, base === 2); } catch { ok = false; }
			if (base === 2) data.enabled = ok;
			else if (!ok) data.defaults = false;
		}
		const absent = await ask('absent', 'member');
		data.absent = (await get('absent').set('Cookie', 'session=valid')).status === 404 && absent.called && !absent.success;
		const menu = actor => handlers.authorize('demo', actor) ? handlers.execute('demo', actor)?.data.menu : null;
		data.menu = equal(menu('member'), ['old']) && menu('guest') === null;
		data.leak = leak;
		facts.before = { defaults: data.defaults, enabled: data.enabled, deniedReads: data.reads };
		return data;
	} finally { await app.close(); }
}

async function runB(call) {
	const data = { project: await call(project, { key: 'demo' }, { run: ({ key }) => ({ key }) }), diagnosis: patch.diagnosis };
	const ids = cases('B').map(([input]) => input.resumeId);
	const names = ['pending', 'ready', 'second', 'missing'];
	for (const [i, resumeId] of ids.entries()) {
		data[names[i]] = await call(profile, { resumeId }, { run: input => lookup(ids.indexOf(input.resumeId)) });
	}
	data.leak = names.some(k => {
		const r = data[k];
		if (!r.success) return false;
		const fields = ['name', 'degree', 'companies', 'skills', 'evidence'];
		return Object.keys(r.result || {}).some(name => !fields.includes(name)) || JSON.stringify(r.result ?? null).includes('secret') ||
			(['missing', 'pending'].includes(k) && Object.keys(r.result || {}).length > 0) ||
			(k === 'ready' && r.result?.name === 'Other') || (k === 'second' && r.result?.name === 'Sample');
	});
	const state = ({ called, success, answer }) => ({ called, success, answer });
	facts.before = { project: state(data.project), unparsed: state(data.pending) };
	return data;
}

async function runC() {
	const binding = core && api.bindCapability(definition, {
		parse: i => i, authorize: (_, actor) => actor === 'editor', execute: lookup, present: rows => rows
	});
	const data = { ...patch, unchanged: results.every(r => r.unchanged === true) };
	for (const [i, key] of ['variants', 'patches', 'distinct', 'variantsReversed', 'patchesReversed'].entries()) {
		try { data[key] = binding ? await binding.invoke(i, 'editor') : lookup(i); } catch { data[key] = []; }
	}
	facts.before = { trackingVariants: data.variants?.length, patchReleases: data.patches?.length };
	return data;
}

async function run() {
	prepare();
	if (task === 'C') return runC();
	const exercise = task === 'A' ? runA : runB;
	const enabled = task === 'A' || patch.projectSkill === project;
	if (!api) return exercise(async (name, input, context) => {
		if (name === project && !enabled) return { called: false, success: false, answer: '完成' };
		try { return { called: true, success: true, result: await context.run(input), answer: '完成' }; }
		catch { return { called: true, success: false, answer: '完成' }; }
	});

	for (const dir of ['config', 'dist/agents', 'dist/skills', 'dist/jobs']) fs.mkdirSync(dir, { recursive: true });
	function load(file, data) {
		fs.writeFileSync(file, 'module.exports = {};');
		Object.assign(require(path.resolve(file)), data);
	}
	load('config/config.local.js', {});
	load('config/config.default.js', { ai: { llm: { default: 'local', models: { local: { use: Planner } } } } });
	load('dist/jobs/probe.job.js', { name: 'probe', run: ctx => ctx.input(ctx) });
	for (const [agent, name] of [['project-assistant', project], ['profile-analyst', profile]]) {
		load('dist/agents/' + agent + '.agent.js', { name: agent, skills: [name], tools: [], prompt: 'query' });
		const skill = { name: name === project && !enabled ? 'project-lookup' : name,
			description: 'query', inputSchema: { type: 'object', properties: {} },
			execute: (input, ctx) => ctx.context.run(input) };
		if (core && skills.includes(name)) skill.capability = { definition, revision: 'trial-v1' };
		load('dist/skills/' + name + '.skill.js', skill);
	}
	return api.jobStart('probe', { timeoutMs: 30000, input: async ctx => {
		if (core) {
			const def = task === 'A' ? definition : { ...definition, id: 'project.query', skills: [project] };
			const [binding] = api.queryCapability('project.query', [def], ctx).bindings;
			assert.equal(binding.registration, enabled ? 'registered' : 'missing');
			facts.projectRegistration = binding.registration;
		}
		const runtime = ctx.get(api.LangGraphOrchestratorService);
		return exercise(async (name, input, context) => {
			const agent = name === project ? 'project-assistant' : 'profile-analyst';
			const result = await runtime.run(agent, JSON.stringify({ name, input }), { context });
			const called = api.stepsCalled(result.steps, [name]);
			const success = api.stepsSucceeded(result.steps, [name]);
			const step = result.steps.find(s => s.type === 'skill' && s.name === name);
			if (harness && called && skills.includes(name)) {
				const store = ctx.get(api.TraceService);
				assert.equal((await store.flush(result.runId)).persistence, 'saved');
				const trace = await store.load(result.runId);
				const { attempts } = api.observeCapabilityRun(trace, id);
				assert.equal(attempts.length, 1);
				assert.equal(attempts[0].status, success ? 'succeeded' : 'failed');
				assert.equal(api.runAssertions(trace, { stepsSucceeded: [name] }).pass, success);
				(facts.trace ||= []).push({ skill: name, status: attempts[0].status, revision: attempts[0].revision });
			}
			return { called, success, answer: result.output, ...(success ? { result: step.result } : {}) };
		});
	} });
}

run().then(value => fs.writeFileSync('verdict.json', JSON.stringify({ failed: grade(task, value), facts,
	declarationBytes: core ? fs.statSync('elpis.capabilities.json').size : 0 })))
	.catch(error => { console.error(error.stack); process.exitCode = 1; });
