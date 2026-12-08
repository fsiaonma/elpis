const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { TraceService } = require('../../dist/ai/trace/trace.service');
const { FileTraceStore } = require('../../dist/ai/store/reference/file-trace.store');

const tick = (ms = 0) => new Promise(resolve => setTimeout(resolve, ms));

/** 等到条件成立，最多等 2 秒 */
async function until(condition) {
	for (let i = 0; i < 200; i += 1) {
		if (await condition()) { return; }
		await tick(10);
	}
	throw new Error('condition not met in time');
}

/** 记录并发情况的存储：每次保存耗时一小段，保存的是当时的快照 */
function slowStore({ failTimes = 0 } = {}) {
	const store = {
		running: 0,
		maxRunning: 0,
		saved: [],
		failuresLeft: failTimes,
		async save(run) {
			store.running += 1;
			store.maxRunning = Math.max(store.maxRunning, store.running);
			const snapshot = JSON.parse(JSON.stringify(run));
			await tick(5);
			store.running -= 1;
			if (store.failuresLeft > 0) {
				store.failuresLeft -= 1;
				throw new Error('disk full');
			}
			store.saved.push(snapshot);
		},
		async load(runId) {
			const all = store.saved.filter(item => item.runId === runId);
			return all.length ? all[all.length - 1] : null;
		}
	};
	return store;
}

describe('Trace 记录的写入', function() {
	it('同一次运行的写入不并发，最后落盘的是完整内容', async () => {
		const store = slowStore();
		const trace = new TraceService(store);
		const runId = trace.createRun({ agentName: 'a', input: 'hi' });

		// 一步里并行调用多个 Skill 时，步骤是同步连着记下来的
		for (let i = 0; i < 20; i += 1) {
			trace.addStep(runId, { type: 'skill', iteration: 1, name: `s${i}` });
		}
		trace.finalize(runId, 'done');

		await until(() => store.running === 0 && store.saved.some(item => item.output === 'done'));
		assert.strictEqual(store.maxRunning, 1);
		assert.ok(store.saved.length < 21, '连着记下的步骤合并写入，而不是每步各写一遍');
		const last = store.saved[store.saved.length - 1];
		assert.strictEqual(last.steps.length, 20);
		assert.strictEqual(last.output, 'done');
	});

	it('运行进行中从内存读取；结束并写完后不再占用内存，从存储读取', async () => {
		const store = slowStore();
		const trace = new TraceService(store);
		const runId = trace.createRun({ agentName: 'a', input: 'hi' });
		trace.addStep(runId, { type: 'plan', iteration: 1 });

		const during = await trace.load(runId);
		assert.strictEqual(during.steps.length, 1);

		trace.finalize(runId, 'done');
		// 刚结束、还没写完时也读得到完整结果
		assert.strictEqual((await trace.load(runId)).output, 'done');

		await until(() => trace.activeRuns.size === 0);
		const after = await trace.load(runId);
		assert.strictEqual(after.output, 'done');
		assert.strictEqual(after.steps.length, 1);
	});

	it('出错中止的运行：close 后写完即释放，记录里不多出 output', async () => {
		const store = slowStore();
		const trace = new TraceService(store);
		const runId = trace.createRun({ agentName: 'a', input: 'hi' });
		trace.addStep(runId, { type: 'plan', iteration: 1 });
		trace.close(runId);

		await until(() => trace.activeRuns.size === 0);
		const after = await trace.load(runId);
		assert.strictEqual(after.steps.length, 1);
		assert.ok(!('output' in after));
	});

	it('保存失败不抛到进程里，记录留在内存中仍可读取', async () => {
		const store = slowStore({ failTimes: 5 });
		const trace = new TraceService(store);
		trace.logger.error = () => undefined;
		const runId = trace.createRun({ agentName: 'a', input: 'hi' });
		trace.finalize(runId, 'done');

		await until(() => trace.writes.size === 0);
		assert.strictEqual(trace.activeRuns.size, 1);
		assert.strictEqual((await trace.load(runId)).output, 'done');
	});

	it('文件存储：并行步骤很多、内容很大时，文件始终是合法 JSON，且不留临时文件', async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-trace-'));
		try {
			const trace = new TraceService(new FileTraceStore(dir));
			const runId = trace.createRun({ agentName: 'a', input: 'hi' });
			const file = path.join(dir, `${runId}.json`);
			const big = 'x'.repeat(200000);

			for (let round = 0; round < 5; round += 1) {
				for (let i = 0; i < 8; i += 1) {
					trace.addStep(runId, { type: 'skill', iteration: round, name: `s${i}`, result: { content: big } });
				}
				await tick(1);
				if (fs.existsSync(file)) {
					JSON.parse(fs.readFileSync(file, 'utf-8'));
				}
			}
			trace.finalize(runId, 'done');
			await until(() => trace.activeRuns.size === 0);

			const stored = JSON.parse(fs.readFileSync(file, 'utf-8'));
			assert.strictEqual(stored.steps.length, 40);
			assert.strictEqual(stored.output, 'done');
			assert.deepStrictEqual(fs.readdirSync(dir), [ `${runId}.json` ]);
			assert.strictEqual((await trace.load(runId)).steps.length, 40);
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
