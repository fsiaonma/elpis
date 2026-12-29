const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { NestFactory } = require('@nestjs/core');
const {
	LangGraphOrchestratorService, capabilityReviewId, compareCapabilityRuns, createFeedbackCandidates,
	loadCapabilityDefinition, observeCapabilityRun, queryCapability, runAssertions
} = require('@fsiaonma/elpis/nest');
const { AppModule } = require('../../dist/app.module');
const { TraceService } = require('../../dist/ai/trace/trace.service');

const root = path.resolve(__dirname, '../..');
const skill = 'project-query';
const capabilityId = 'project.query';
const agent = 'project-assistant';
// 按应用的字段约定独立编写，不从任一版本的返回值生成。
const cases = [
	{ key: 'demo', modelKey: 'local', name: 'Demo', desc: 'Public' },
	{ key: 'control', modelKey: 'local', name: 'Control', desc: 'Public' }
];

class Planner {
	async chat(messages) {
		const last = messages.at(-1);
		if (last.role === 'tool') {
			assert.doesNotMatch(last.content, /policy-v|ProjectQuery.capability/);
			return { role: 'assistant', content: '已查询项目摘要' };
		}
		return { role: 'assistant', content: '', tool_calls: [{
			id: 'query', type: 'function', function: { name: skill, arguments: last.content }
		}] };
	}
}

function prepare(tmp) {
	const dir = path.join(tmp, 'consumer');
	const source = path.join(root, 'examples/project-query');
	fs.cpSync(path.join(source, 'app'), path.join(dir, 'app'), { recursive: true });
	fs.copyFileSync(path.join(source, 'tsconfig.json'), path.join(dir, 'tsconfig.json'));
	fs.copyFileSync(path.join(root, 'elpis.capabilities.json'), path.join(dir, 'elpis.capabilities.json'));
	fs.symlinkSync(path.join(root, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');
	fs.mkdirSync(path.join(dir, 'node_modules/@fsiaonma'), { recursive: true });
	fs.symlinkSync(root, path.join(dir, 'node_modules/@fsiaonma/elpis'), 'junction');
	execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', dir], { stdio: 'inherit' });
	process.chdir(dir);
	fs.mkdirSync('model/local/project', { recursive: true });
	fs.writeFileSync('model/local/model.js', "module.exports = { desc: 'Public' };");
	fs.writeFileSync('model/local/project/demo.js', "module.exports = { name: 'Demo', homePage: '/home' };");
	fs.writeFileSync('model/local/project/control.js', "module.exports = { name: 'Control' };");
	fs.mkdirSync('config');
	fs.writeFileSync('config/config.local.js', 'module.exports = {};');
	fs.writeFileSync('config/config.default.js', 'module.exports = {};');
}

async function replay(revision, includeHomePage) {
	const config = require(path.resolve('config/config.default.js'));
	config.ai = { llm: { default: 'local', models: { local: { use: Planner } } } };
	config.projectQuery = { canRead: user => user === 'member', includeHomePage };
	const definition = loadCapabilityDefinition(capabilityId);
	// 在扫描前接入本次部署的绑定，两轮使用不同应用上下文。
	require(path.resolve('dist/skills/project-query.skill.js')).default.capability = { definition, revision };
	const app = await NestFactory.createApplicationContext(AppModule.register(), { logger: false, abortOnError: false });
	try {
		const { ProjectQuery } = require(path.resolve('dist/modules/project-query/project-query.module.js'));
		const runtime = app.get(LangGraphOrchestratorService);
		const traces = app.get(TraceService);
		const saved = [];
		const [binding] = queryCapability(capabilityId, [definition], app, { expectedRevision: revision }).bindings;
		assert.equal(binding.verification.state, 'matched');
		assert.deepEqual(binding.agents, [agent]);
		for (const { key } of cases) {
			const input = JSON.stringify({ projKey: key });
			const options = { context: app.get(ProjectQuery).agentContext('member') };
			let result;
			if (key === 'demo') result = await runtime.run(agent, input, options);
			else {
				for await (const event of runtime.streamRun(agent, input, options)) {
					if (event.event === 'done') result = event.data;
				}
			}
			for (let i = 0; i < 200 && traces.activeRuns.has(result.runId); i++) await delay(5);
			assert.equal(traces.activeRuns.has(result.runId), false);
			const trace = await traces.load(result.runId);
			assert.equal(trace.runId, result.runId);
			const [attempt] = observeCapabilityRun(trace, capabilityId).attempts;
			assert.equal(attempt.revision, revision);
			assert.equal(attempt.implementation, definition.implementation);
			assert.equal(runAssertions(trace, {
				stepsCalled: [skill], stepsSucceeded: [skill], outputContainsAny: ['已查询项目摘要']
			}).pass, true);
			saved.push(trace);
		}
		return saved;
	} finally {
		await app.close();
	}
}

describe('V3-05 项目摘要落盘复验', function() {
	this.timeout(20000);
	it('相同的执行与回答均通过，独立字段规则检出首页泄露并验证修复，另一个项目保持通过', async () => {
		const cwd = process.cwd();
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-replay-'));
		try {
			prepare(tmp);
			const before = await replay('policy-v1', true);
			const after = await replay('policy-v2', false);
			const outcomes = cases.map((expectedResult, i) => {
				const rule = { capabilityId, skill, expectedResult };
				const [candidate] = createFeedbackCandidates(before[i],
					[{ runId: before[i].runId, source: 'eval', correction: '已查询项目摘要' }],
					({ input, correction }) => ({ input, expectedText: correction }));
				const review = {
					candidateId: candidate.id, reviewId: capabilityReviewId(candidate, rule),
					status: 'confirmed', reviewerId: 'simulated-reviewer'
				};
				const result = compareCapabilityRuns({ before: before[i], after: after[i], candidate, rule, reviews: [review] });
				assert.equal(result.before.answerMatches, true);
				assert.equal(result.before.resultMatches, i === 1);
				assert.equal(result.after.verdict, 'passed');
				assert.doesNotMatch(JSON.stringify(result), /homePage|Public|已查询项目摘要/);
				return result.outcome;
			});
			assert.deepEqual(outcomes, ['fixed', 'still-passed']);
			const original = JSON.parse(fs.readFileSync(path.join('.elpis/trace', before[0].runId + '.json'), 'utf8'));
			assert.deepEqual(original, before[0]);
			assert.deepEqual(original.steps.find(s => s.type === 'skill').result, { ...cases[0], homePage: '/home' });
		} finally {
			process.chdir(cwd);
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});
});
