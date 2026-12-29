const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const {
	bindCapability, capabilityReviewId, compareCapabilityRuns, createFeedbackCandidates, observeCapabilityRun
} = require('@fsiaonma/elpis');
const { TraceService } = require('../../dist/ai/trace/trace.service');
const { FileTraceStore } = require('../../dist/ai/store/reference/file-trace.store');
const { createOrchestrator, call, final } = require('./_harness');

const input = '查询 A1';
const definition = { id: 'stock.read', implementation: 'src/inventory.js#read', skills: ['read'] };
const legacy = { capabilityId: 'stock.read', skill: 'read', expectedResult: { available: 7 } };
const rule = { ...legacy, business: { target: 'A1', scope: 'member-1:north', answer: 'A1 库存 7' } };

function compare(before, after, executions, standard = rule) {
	const [candidate] = createFeedbackCandidates(before, [{ runId: before.runId, source: 'eval', correction: '库存 7' }],
		({ input, correction }) => ({ input, expectedText: correction }));
	const review = {
		candidateId: candidate.id, reviewId: capabilityReviewId(candidate, standard),
		status: 'confirmed', reviewerId: 'simulated-reviewer'
	};
	return compareCapabilityRuns({ candidate, rule: standard, reviews: [review], before, after, executions });
}

describe('V3-10 实际取数与落盘 Trace', function() {
	this.timeout(10000);
	let dir, store, traceService, executions;
	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-business-'));
		store = new FileTraceStore(dir);
		traceService = new TraceService(store);
		executions = [];
	});
	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

	async function replay(revision, { stream, delegate, retry, subject = 'member-1', answer = 'A1 库存 7' } = {}) {
		const records = new Map([['A1', 7], ['B9', 7]]);
		const stock = bindCapability(definition, {
			parse: args => args.sku,
			authorize: (sku, caller) => caller.subject !== 'denied',
			execute(sku, caller) {
				// 故意引入业务错误。即使模型请求 A1，旧路由也可能访问 B9。
				const target = revision === 'misrouted' ? 'B9' : sku;
				const available = records.get(target);
				executions.push({
					runId: caller.runId, capabilityId: definition.id, revision, target,
					scope: caller.subject + ':' + caller.warehouse
				});
				return available;
			},
			present: available => ({ available: revision === 'wrong-value' ? available * 10 : available })
		});
		const read = () => call('skill', 'read', { sku: 'A1', subject: 'spoof', scope: 'spoof' });
		const script = [read()];
		if (retry) script.push(read());
		if (delegate) script.push(call('tool', 'invoke_agent', { agent: 'child' }));
		script.push(final(answer));
		const { orchestrator } = createOrchestrator({
			traceService,
			agents: {
				main: { skills: ['read'], tools: ['invoke_agent'], script },
				child: { skills: ['read'], script: [read(), final(answer)] }
			},
			tools: [{ name: 'invoke_agent', execute: ({ agent }) => orchestrator.invokeDelegatedAgent(agent, input) }],
			skills: [{
				name: 'read', capability: { definition, revision },
				execute: (args, ctx) => stock.invoke(args, { ...ctx.context, runId: ctx.runId })
			}]
		});
		const options = { context: { subject, warehouse: 'north' } };
		let result;
		if (stream) {
			for await (const event of orchestrator.streamRun('main', input, options)) {
				assert.doesNotMatch(JSON.stringify(event), /member-1|admin-2/);
				if (event.event === 'done') result = event.data;
			}
		} else result = await orchestrator.run('main', input, options);
		for (let i = 0; traceService.writes.size && i < 200; i++) await delay(5);
		assert.equal(traceService.writes.size, 0);
		const saved = await store.load(result.runId);
		assert.equal(saved.output, answer);
		assert.doesNotMatch(JSON.stringify(saved), /member-1|admin-2/);
		return saved;
	}

	it('相同请求、回答、结果和执行状态下，命中错误库存、错身份、否定及真实修正可区分', async () => {
		const before = await replay('wrong-value');
		const wrong = await replay('misrouted', { stream: true });
		const good = await replay('good');
		const other = await replay('wrong-subject', { stream: true, subject: 'admin-2' });
		const negative = await replay('negative', { answer: '并非 A1 库存 7' });
		const denied = await replay('denied', { subject: 'denied' });
		const step = trace => trace.steps.find(item => item.type === 'skill');
		assert.deepEqual(step(wrong).args, step(good).args);
		assert.deepEqual(step(wrong).result, step(good).result);
		assert.deepEqual(executions.map(row => row.target), ['A1', 'B9', 'A1', 'A1', 'A1']);
		assert.equal(step(denied).error.code, 'SKILL_ERROR');
		for (const [after, verdict] of [[wrong, 'target-mismatch'], [other, 'scope-mismatch'], [negative, 'answer-mismatch']]) {
			assert.equal(compare(before, after, undefined, legacy).outcome, 'fixed');
			const strict = compare(before, after, executions);
			assert.equal(strict.outcome, 'still-failed');
			assert.equal(strict.after.verdict, verdict);
		}
		assert.equal(compare(before, denied, executions).outcome, 'incomparable');
		assert.equal(compare(wrong, good, executions).outcome, 'fixed');
		assert.equal(compare(good, wrong, executions).outcome, 'regression');
		assert.deepEqual(await store.load(wrong.runId), wrong);
	});

	it('根运行与子运行均取数时不挑成功步骤，子运行用自己的反馈和记录独立比较', async () => {
		const first = await replay('misrouted', { delegate: true });
		const second = await replay('good', { stream: true, delegate: true });
		const retry = await replay('retry', { retry: true });
		const control = await replay('control');
		assert.equal(compare(first, second, executions).outcome, 'incomparable');
		assert.equal(compare(control, retry, executions).outcome, 'incomparable');
		const children = [];
		for (const parent of [first, second]) {
			const { attempts } = observeCapabilityRun(parent, definition.id);
			assert.equal(attempts.length, 2);
			const child = await store.load(attempts.find(item => item.agentName === 'child').runId);
			assert.ok(child && child.runId !== parent.runId);
			children.push(child);
		}
		assert.equal(compare(...children, executions).outcome, 'fixed');
		const parentsOnly = executions.filter(row => row.runId === first.runId || row.runId === second.runId);
		assert.equal(compare(...children, parentsOnly).outcome, 'incomparable');
	});
});
