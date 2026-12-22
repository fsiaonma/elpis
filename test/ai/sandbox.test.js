const assert = require('node:assert/strict');
const { getEventListeners } = require('node:events');
const { AgentRunAbortedError, SandboxError, runInSandbox, stepsSucceeded } = require('@fsiaonma/elpis/nest');
const { call, final, createOrchestrator, toolMessages } = require('./_harness');

const limits = { timeoutMs: 500, cpuTimeMs: 200, memoryMb: 128, maxOutputBytes: 1024 };
const task = { operation: 'parse_resume', inputRef: 'doc-42', limits };
const pending = () => new Promise(() => {});

// 模拟事件循环忙于同步工作，Promise 先于已到期的定时器恢复。
function delayTimers() {
	Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
}

function fixture(execute = async () => 'summary', cleanup = async () => {}) {
	const started = [];
	const cleaned = [];
	const adapter = {
		execute(request, signal) {
			started.push({ request, signal });
			return execute(request, signal);
		},
		cleanup(id, signal) {
			cleaned.push({ id, signal });
			return cleanup(id, signal);
		}
	};
	return { adapter, started, cleaned };
}

function documentSkill(adapter, budget = limits) {
	return {
		name: 'parse-document',
		inputSchema: { type: 'object', properties: {}, additionalProperties: false },
		execute(_args, ctx) {
			return runInSandbox(adapter, {
				operation: 'parse_resume', inputRef: ctx.context.documentRef, limits: budget,
				runId: ctx.runId, signal: ctx.signal
			});
		}
	};
}

describe('T06 外部 Sandbox 执行契约', function() {
	it('旧 Skill 和 Tool 无需适配器', async () => {
		const { orchestrator } = createOrchestrator({
			agents: { a: { skills: [ 'read' ], tools: [ 'find' ], script: [
				call('skill', 'read', {}), call('tool', 'find', {}), final('ok')
			] } },
			skills: [ { name: 'read', execute: async () => 'read' } ],
			tools: [ { name: 'find', execute: async () => 'found' } ]
		});
		const result = await orchestrator.run('a', 'go');
		assert.ok(stepsSucceeded(result.steps, [ 'read', 'find' ]));
	});

	it('只发送约定字段，忽略调用方提交的执行 ID，成功后等待清理并移除监听', async () => {
		const parent = new AbortController();
		let released = false;
		const { adapter, started, cleaned } = fixture(undefined, async () => {
			await new Promise(resolve => setImmediate(resolve));
			released = true;
		});
		const result = await runInSandbox(adapter, {
			...task, runId: 'r1', signal: parent.signal, executionId: 'client-id',
			limits: { ...limits, extra: 'secret' }, env: { token: 'secret' }, context: { user: 'secret' }
		});
		assert.equal(result, 'summary');
		assert.equal(released, true);
		const { executionId } = started[0].request;
		assert.ok(executionId && executionId !== 'client-id');
		assert.deepEqual(started[0].request, { ...task, runId: 'r1', executionId });
		assert.deepEqual(cleaned.map(c => c.id), [ executionId ]);
		assert.equal(getEventListeners(parent.signal, 'abort').length, 0);
	});

	it('拒绝无适配器、路径、缺失引用和无效资源限额，分派前不清理', async () => {
		const { adapter, started, cleaned } = fixture();
		for (const invalid of [ undefined, {}, { execute: adapter.execute } ]) {
			await assert.rejects(runInSandbox(invalid, task), /adapter/i);
		}
		for (const change of [
			{ operation: '' }, { operation: 'parse file' }, { inputRef: '/data/resumes/file.pdf' },
			{ inputRef: '../file' }, { inputRef: undefined }, { signal: {} }, { cleanupTimeoutMs: 0 },
			{ cleanupTimeoutMs: 2 ** 31 }, { limits: undefined }
		]) {
			await assert.rejects(runInSandbox(adapter, { ...task, ...change }), /operation|inputRef|signal|limits|cleanupTimeoutMs/);
		}
		for (const change of [
			{ timeoutMs: 2 ** 31 }, { timeoutMs: NaN }, { memoryMb: 0 }, { memoryMb: '32' },
			{ cpuTimeMs: -1 }, { maxOutputBytes: 0.5 }, { maxOutputBytes: Infinity }
		]) {
			await assert.rejects(runInSandbox(adapter, { ...task, limits: { ...limits, ...change } }), RangeError);
		}
		assert.equal(started.length, 0);
		assert.equal(cleaned.length, 0);
	});

	it('按 UTF-8 字节限制返回文本，非文本和超限内容不回填，均清理', async () => {
		const options = { ...task, limits: { ...limits, maxOutputBytes: 3 } };
		const { adapter, cleaned } = fixture(async () => '中');
		assert.equal(await runInSandbox(adapter, options), '中');
		assert.equal(cleaned.length, 1);
		for (const [ output, code ] of [ [ '中文', 'SANDBOX_OUTPUT_LIMIT' ], [ {}, 'SANDBOX_INVALID_OUTPUT' ] ]) {
			const failed = fixture(async () => output);
			await assert.rejects(runInSandbox(failed.adapter, options), { code });
			assert.equal(failed.cleaned.length, 1);
		}
	});

	it('定时器迟到时仍拒绝超时的执行结果，并且只清理对应的执行 ID', async () => {
		const { adapter, started, cleaned } = fixture(async () => {
			await Promise.resolve();
			delayTimers();
			return 'late result';
		});
		await assert.rejects(runInSandbox(adapter, { ...task, limits: { ...limits, timeoutMs: 10 } }),
			{ code: 'SANDBOX_TIMEOUT' });
		assert.equal(started[0].signal.aborted, true);
		assert.deepEqual(cleaned.map(c => c.id), [ started[0].request.executionId ]);
		assert.equal(cleaned[0].signal.aborted, false);
	});

	it('清理在定时器执行前超时不能算成功，若执行失败则保留两个原因', async () => {
		for (const failed of [ false, true ]) {
			const { adapter, cleaned } = fixture(async () => {
				if (failed) throw Error('private');
				return 'ok';
			}, async () => delayTimers());
			await assert.rejects(runInSandbox(adapter, { ...task, cleanupTimeoutMs: 10 }), failed
				? { code: 'SANDBOX_EXECUTION_FAILED', cleanupCode: 'SANDBOX_CLEANUP_TIMEOUT' }
				: { code: 'SANDBOX_CLEANUP_TIMEOUT' });
			assert.equal(cleaned.length, 1);
			assert.equal(cleaned[0].signal.aborted, true);
		}
	});

	it('执行超时中止信号，适配器忽略取消时仍清理，迟到失败不触发第二次清理', async () => {
		let rejectLate;
		const { adapter, started, cleaned } = fixture(() => new Promise((_, reject) => { rejectLate = reject; }));
		await assert.rejects(runInSandbox(adapter, { ...task, limits: { ...limits, timeoutMs: 15 } }),
			{ code: 'SANDBOX_TIMEOUT' });
		assert.equal(started[0].signal.aborted, true);
		assert.equal(cleaned[0].signal.aborted, false);
		assert.equal(cleaned[0].id, started[0].request.executionId);
		rejectLate(new Error('late failure'));
		await new Promise(resolve => setImmediate(resolve));
		assert.equal(cleaned.length, 1);
	});

	it('提前取消不分派，运行中取消不把外部原因或已取消信号交给清理', async () => {
		const parent = new AbortController();
		const { adapter, started, cleaned } = fixture(() => {
			parent.abort(new Error('private reason'));
			return pending();
		});
		const run = () => runInSandbox(adapter, { ...task, signal: parent.signal });
		await assert.rejects(run(), { code: 'SANDBOX_ABORTED' });
		await assert.rejects(run(), { code: 'SANDBOX_ABORTED' });
		assert.equal(started.length, 1);
		assert.equal(started[0].signal.aborted, true);
		assert.doesNotMatch(String(started[0].signal.reason), /private/);
		assert.equal(cleaned.length, 1);
		assert.equal(cleaned[0].signal.aborted, false);
		assert.equal(getEventListeners(parent.signal, 'abort').length, 0);
	});

	it('清理期间收到取消，等待清理完成后丢弃执行结果', async () => {
		const parent = new AbortController();
		let released = false;
		const { adapter, cleaned } = fixture(undefined, async () => {
			parent.abort();
			await new Promise(resolve => setImmediate(resolve));
			released = true;
		});
		await assert.rejects(runInSandbox(adapter, { ...task, signal: parent.signal }), { code: 'SANDBOX_ABORTED' });
		assert.equal(released, true);
		assert.equal(cleaned.length, 1);
		assert.equal(cleaned[0].signal.aborted, false);
	});

	it('同一信号上的其他监听器停止传播时仍及时取消，不误报超时', async () => {
		const parent = new AbortController();
		parent.signal.addEventListener('abort', event => event.stopImmediatePropagation(), { once: true });
		const { adapter, started, cleaned } = fixture(() => {
			parent.abort();
			return pending();
		});
		await assert.rejects(runInSandbox(adapter, { ...task, limits: { ...limits, timeoutMs: 50 }, signal: parent.signal }),
			{ code: 'SANDBOX_ABORTED' });
		assert.equal(started[0].signal.reason.code, 'SANDBOX_ABORTED');
		assert.equal(getEventListeners(parent.signal, 'abort').length, 0);
		assert.equal(cleaned.length, 1);
	});

	it('清理期间取消且清理失败或超时，两个原因均可查询', async () => {
		for (const cleanupCode of [ 'SANDBOX_CLEANUP_FAILED', 'SANDBOX_CLEANUP_TIMEOUT' ]) {
			const parent = new AbortController();
			const { adapter, cleaned } = fixture(undefined, () => {
				parent.abort(new Error('private reason'));
				if (cleanupCode === 'SANDBOX_CLEANUP_TIMEOUT') return pending();
				throw Error('private cleanup');
			});
			await assert.rejects(runInSandbox(adapter, { ...task, signal: parent.signal, cleanupTimeoutMs: 20 }),
				{ code: 'SANDBOX_ABORTED', cleanupCode });
			assert.equal(cleaned.length, 1);
			assert.equal(cleaned[0].signal.aborted, cleanupCode === 'SANDBOX_CLEANUP_TIMEOUT');
		}
	});

	it('适配器读取方法失败时不暴露初始化异常，不分派也不清理', async () => {
		for (const method of [ 'execute', 'cleanup' ]) {
			const { adapter, started, cleaned } = fixture();
			Object.defineProperty(adapter, method, { get() { throw Error('private endpoint'); } });
			await assert.rejects(runInSandbox(adapter, task), error => {
				assert.match(error.message, /adapter/i);
				assert.doesNotMatch(error.message, /private/);
				return true;
			});
			assert.equal(started.length + cleaned.length, 0);
		}
	});

	it('每个适配器方法只读取一次，执行中更新实例不改变已分派任务的清理方法', async () => {
		const calls = [];
		let reads = 0;
		const adapter = {
			get execute() {
				reads++;
				return async function(request) {
					this.id = request.executionId;
					Object.defineProperty(this, 'cleanup', { value: async () => calls.push('replacement') });
					return 'ok';
				};
			},
			get cleanup() {
				reads++;
				return async function(id) { calls.push([ this.id, id ]); };
			}
		};
		assert.equal(await runInSandbox(adapter, task), 'ok');
		assert.deepEqual(calls, [ [ adapter.id, adapter.id ] ]);
		assert.equal(reads, 2);
	});

	it('适配器为中止原因附加的内容不会进入 Skill、Trace 或模型消息', async () => {
		const { adapter, cleaned } = fixture((request, signal) => {
			signal.addEventListener('abort', () => { signal.reason.message += ' private document'; });
			return pending();
		});
		const skill = documentSkill(adapter, { ...limits, timeoutMs: 15 });
		const { orchestrator, traces, planCalls } = createOrchestrator({
			agents: { a: { skills: [ skill.name ], script: [ call('skill', skill.name, {}), final('failed') ] } },
			skills: [ skill ]
		});
		const result = await orchestrator.run('a', 'go', { context: { documentRef: 'doc-42' } });
		assert.equal(result.steps.find(s => s.type === 'skill').error.message, 'SANDBOX_TIMEOUT');
		assert.doesNotMatch(JSON.stringify([ traces, toolMessages(planCalls[1]) ]), /private/);
		assert.equal(cleaned.length, 1);
	});

	it('清理超时独立中止，清理失败不能报告成功，双重失败保留执行原因', async () => {
		const slow = fixture(undefined, pending);
		await assert.rejects(runInSandbox(slow.adapter, { ...task, cleanupTimeoutMs: 15 }),
			{ code: 'SANDBOX_CLEANUP_TIMEOUT' });
		assert.equal(slow.cleaned[0].signal.aborted, true);
		const fail = () => { throw new Error('private details'); };
		await assert.rejects(runInSandbox(fixture(undefined, fail).adapter, task), { code: 'SANDBOX_CLEANUP_FAILED' });
		const both = fixture(fail, fail);
		await assert.rejects(runInSandbox(both.adapter, task), err => {
			assert.ok(err instanceof SandboxError);
			assert.equal(err.code, 'SANDBOX_EXECUTION_FAILED');
			assert.equal(err.cleanupCode, 'SANDBOX_CLEANUP_FAILED');
			assert.doesNotMatch(err.message, /private/);
			return true;
		});
		assert.equal(both.cleaned.length, 1);
	});

	it('run 并发调用独立分配 ID，固定操作只使用服务端引用，未声明的 Skill 不分派', async () => {
		const { adapter, started, cleaned } = fixture();
		const batch = call('skill', 'parse-document', { inputRef: 'model', operation: 'other' });
		batch.response.tool_calls.push(...call('skill', 'parse-document', {}).response.tool_calls);
		const { orchestrator, traces } = createOrchestrator({
			agents: {
				a: { skills: [ 'parse-document' ], script: [ batch, final('ok') ] },
				b: { script: [ call('skill', 'parse-document', {}), final('denied') ] }
			},
			skills: [ documentSkill(adapter) ]
		});
		const options = { context: { documentRef: 'doc-42', secret: 'private' } };
		await orchestrator.run('b', 'go', options);
		assert.equal(started.length, 0);
		const result = await orchestrator.run('a', 'go', options);
		assert.equal(started.length, 2);
		const ids = started.map(s => s.request.executionId);
		assert.notEqual(ids[0], ids[1]);
		for (const { request } of started) {
			assert.deepEqual(request, { ...task, runId: result.runId, executionId: request.executionId });
		}
		assert.deepEqual(cleaned.map(c => c.id).sort(), ids.sort());
		assert.ok(stepsSucceeded(result.steps, [ 'parse-document' ]));
		assert.doesNotMatch(JSON.stringify(traces), /doc-42|private/);
	});

	it('streamRun 在分派前执行 Guardrail，适配器失败沿用 Skill 错误且不泄漏原始异常', async () => {
		const { adapter, started, cleaned } = fixture(async () => { throw Error('private document'); });
		const { orchestrator, traces, planCalls } = createOrchestrator({
			guardrail: { validateArguments: true },
			agents: { a: { skills: [ 'parse-document' ], script: [
				call('skill', 'parse-document', { file_path: 'model-path' }),
				call('skill', 'parse-document', {}), final('failed')
			] } },
			skills: [ documentSkill(adapter) ]
		});
		const steps = [];
		let done;
		for await (const event of orchestrator.streamRun('a', 'go', { context: { documentRef: 'doc-42' } })) {
			if (event.event === 'step') steps.push(event.data);
			if (event.event === 'done') done = event.data;
		}
		assert.equal(started.length, 1);
		assert.equal(cleaned.length, 1);
		assert.ok(steps.some(s => s.type === 'guardrail'));
		const error = steps.find(s => s.type === 'skill').error;
		assert.equal(error.code, 'SKILL_ERROR');
		assert.match(error.message, /SANDBOX_EXECUTION_FAILED/);
		assert.equal(stepsSucceeded(steps, [ 'parse-document' ]), false);
		assert.deepEqual(steps, done.steps);
		assert.deepEqual(steps, traces[done.runId].steps);
		assert.doesNotMatch(JSON.stringify([ steps, toolMessages(planCalls[2]) ]), /private|doc-42/);
	});

	it('委派使用子运行 ID，子 Skill 沿用服务端上下文', async () => {
		const { adapter, started } = fixture();
		const { orchestrator } = createOrchestrator({
			agents: {
				parent: { tools: [ 'invoke_agent' ], script: [ call('tool', 'invoke_agent', {}), final('done') ] },
				child: { skills: [ 'parse-document' ], script: [ call('skill', 'parse-document', {}), final('ok') ] }
			},
			tools: [ { name: 'invoke_agent', execute: () => orchestrator.invokeDelegatedAgent('child', 'go') } ],
			skills: [ documentSkill(adapter) ]
		});
		const run = await orchestrator.run('parent', 'go', { context: { documentRef: 'doc-42' } });
		assert.equal(started[0].request.runId, run.steps.find(s => s.type === 'delegation').childRunId);
		assert.equal(started[0].request.inputRef, 'doc-42');
	});

	it('运行取消仍抛出 AgentRunAbortedError，清理请求在运行结束前发出', async () => {
		const parent = new AbortController();
		const { adapter, cleaned } = fixture(() => { parent.abort(); return pending(); });
		const { orchestrator } = createOrchestrator({
			agents: { a: { skills: [ 'parse-document' ], script: [ call('skill', 'parse-document', {}) ] } },
			skills: [ documentSkill(adapter) ]
		});
		await assert.rejects(orchestrator.run('a', 'go', {
			signal: parent.signal, context: { documentRef: 'doc-42' }
		}), AgentRunAbortedError);
		assert.equal(cleaned.length, 1);
	});
});
