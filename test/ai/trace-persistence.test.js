const assert = require('node:assert/strict');
const { setTimeout: delay } = require('node:timers/promises');
const { TraceService } = require('../../dist/ai/trace/trace.service');

function setup(save, options = {}, load = async () => null) {
	const trace = new TraceService({ save, load }, { get: () => ({ timeoutMs: 80, shutdownMs: 40, ...options }) });
	const errors = [];
	trace.logger.error = (...args) => errors.push(args);
	return { trace, errors, begin: () => trace.createRun({ agentName: 'echo', input: 'private-input' }) };
}

describe('V3-12 Trace 终态与存储', function() {
	it('运行完成与最终保存分别可查。合并中间写入，异步 Store 读到独立快照', async () => {
		const saved = [];
		const { trace, begin } = setup(async row => { saved.push(row); await delay(8); });
		const id = begin();
		const step = { type: 'delegation', iteration: 1, status: 'running', steps: [] };
		trace.addStep(id, step);
		step.status = 'done';
		step.steps.push({ type: 'final' });
		trace.finalize(id, 'ok');
		assert.deepEqual(trace.status(id), { execution: 'completed', persistence: 'pending' });
		assert.deepEqual(await trace.flush(id), { execution: 'completed', persistence: 'saved' });
		assert.equal(saved.length, 2);
		assert.equal(saved[0].steps[0].status, 'running');
		assert.equal(saved[0].steps[0].steps.length, 0);
		assert.equal(saved[0].output, undefined);
		assert.equal(saved[1].steps[0].status, 'done');
		assert.equal(trace.activeRuns.size, 0);
		assert.equal(trace.status('old'), undefined);
	});

	it('最终保存才标记成功，明确失败有限重试，日志无原始异常，后续运行可恢复', async () => {
		let hits = 0;
		const { trace, errors, begin } = setup(async row => {
			hits++;
			if (row.output && hits < 4) throw Error('private-store');
		}, { retries: 1 });
		const id = begin();
		trace.addStep(id, { type: 'plan', iteration: 1 });
		trace.finalize(id, 'ok');
		assert.deepEqual(await trace.flush(id), { execution: 'completed', persistence: 'failed', reason: 'store' });
		assert.equal(hits, 3);
		assert.equal((await trace.load(id)).output, 'ok');
		assert.ok(errors.length);
		assert.doesNotMatch(JSON.stringify(errors), /private-/);
		const next = begin();
		trace.close(next);
		assert.deepEqual(await trace.flush(next), { execution: 'failed', persistence: 'saved' });
		assert.equal(trace.status(id).persistence, 'failed');
		await trace.onModuleDestroy();
		assert.equal(trace.activeRuns.size, 0);
	});

	it('短暂失败恢复后才报告 saved。取消保留取消终态', async () => {
		let attempts = 0;
		const { trace, begin } = setup(async () => { if (++attempts === 1) throw Error('temporary'); });
		const id = begin();
		trace.finalize(id, 'Run aborted.', 'cancelled');
		assert.deepEqual(await trace.flush(id), { execution: 'cancelled', persistence: 'saved' });
		assert.equal(attempts, 2);
		trace.status(id).persistence = 'failed';
		assert.equal(trace.status(id).persistence, 'saved');
	});

	it('无响应写入有界，迟到成功不改状态。挂起写入仍占限额，真正结束后再放行', async () => {
		let release, signal, hits = 0;
		const { trace, begin } = setup(async (row, abort) => {
			hits++;
			if (hits === 1) {
				signal = abort;
				await new Promise(resolve => { release = resolve; });
			}
		}, { maxPending: 1, timeoutMs: 20 });
		const id = begin();
		trace.addStep(id, { type: 'plan', iteration: 1 });
		trace.finalize(id, 'ok');
		assert.equal((await trace.flush(id)).reason, 'timeout');
		assert.equal(signal.aborted, true);
		assert.equal(trace.writes.size, 0);
		const second = begin();
		trace.finalize(second, 'next');
		assert.equal((await trace.flush(second)).reason, 'capacity');
		assert.equal(hits, 1);
		release();
		await delay(5);
		assert.equal(trace.status(id).reason, 'timeout');
		const third = begin();
		trace.finalize(third, 'third');
		assert.equal((await trace.flush(third)).persistence, 'saved');
	});

	it('连续失败和超大记录不无限保留，序列化失败不会阻断业务', async () => {
		const { trace, begin } = setup(async () => { throw Error('private'); }, { maxRetained: 2, maxBytes: 1024 });
		const ids = [];
		for (let i = 0; i < 20; i++) {
			const id = begin();
			ids.push(id);
			trace.finalize(id, 'ok');
			assert.equal((await trace.flush(id)).reason, 'store');
		}
		assert.equal(trace.activeRuns.size, 2);
		assert.equal(await trace.load(ids[0]), null);
		assert.equal((await trace.load(ids.at(-1))).output, 'ok');
		const large = begin();
		trace.finalize(large, 'a'.repeat(5000));
		assert.equal((await trace.flush(large)).reason, 'size');
		assert.ok(!trace.activeRuns.has(large));
		const circular = {};
		circular.self = circular;
		const malformed = trace.createRun({ agentName: 'a', input: circular });
		trace.close(malformed);
		assert.equal((await trace.flush(malformed)).reason, 'serialization');
		assert.ok(!trace.activeRuns.has(malformed));
	});

	it('状态回执数量和失败内容总字节数有界，超限配置启动即报错', async () => {
		assert.throws(() => setup(async () => {}, { retries: 1000 }), /retries/);
		const { trace, begin } = setup(async () => { throw Error('store'); }, { maxBytes: 512, retries: 0 });
		const oldest = begin();
		trace.finalize(oldest, 'x'.repeat(200));
		await trace.flush(oldest);
		for (let i = 0; i < 1024; i++) {
			const id = begin();
			trace.finalize(id, 'x'.repeat(200));
			await trace.flush(id);
		}
		assert.equal(trace.status(oldest), undefined);
		assert.equal(trace.activeRuns.size, 1);
	});

	it('卡住的读取也受限。超时和关闭通知适配器，旧读取结束后可恢复', async () => {
		let release, signal;
		const { trace } = setup(async () => {}, { maxPending: 1, timeoutMs: 20 }, async (runId, abort) => {
			if (runId === 'slow') {
				signal = abort;
				await new Promise(resolve => { release = resolve; });
			}
			return { runId, steps: [] };
		});
		await assert.rejects(trace.load('slow'), /timeout/);
		assert.ok(signal.aborted);
		await assert.rejects(trace.load('other'), /capacity/);
		release();
		await delay(2);
		assert.equal((await trace.load('other')).runId, 'other');
		const pending = assert.rejects(trace.load('slow'), /shutdown/);
		await delay(1);
		await trace.onModuleDestroy();
		await pending;
		assert.ok(signal.aborted);
		release();
	});

	it('失败快照淘汰时不能把旧的中间文件当作最终结果', async () => {
		let partial;
		const { trace, begin } = setup(async row => {
			if (row.output) throw Error('private');
			partial = row;
		}, { maxRetained: 0 }, async () => partial);
		const id = begin();
		trace.addStep(id, { type: 'plan', iteration: 1 });
		trace.finalize(id, 'ok');
		assert.equal((await trace.flush(id)).persistence, 'failed');
		assert.equal(partial.steps.length, 1);
		assert.equal(await trace.load(id), null);
	});

	it('关闭给正常写入留出时间，到期中止未决写入并释放，拒绝错位的历史记录', async () => {
		let signal;
		const { trace, begin } = setup(async (row, abort) => {
			if (row.output === 'ok') return delay(8);
			signal = abort;
			await new Promise(() => {});
		}, { timeoutMs: 3000 }, async () => ({ runId: 'other', steps: [] }));
		assert.equal(await trace.load('unknown'), null);
		const id = begin();
		const slow = begin();
		trace.finalize(id, 'ok');
		trace.finalize(slow, 'slow');
		await trace.onModuleDestroy();
		assert.equal(trace.status(id).persistence, 'saved');
		assert.equal(trace.status(slow).reason, 'shutdown');
		assert.equal(signal.aborted, true);
		assert.equal(trace.writes.size, 0);
		assert.equal(trace.activeRuns.size, 0);
	});
});
