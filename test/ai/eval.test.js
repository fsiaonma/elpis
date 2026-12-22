const assert = require('node:assert/strict');
const { runAssertions, stepsContain, stepsCalled, stepsSucceeded } = require('@fsiaonma/elpis/nest');
const { call, final, createOrchestrator } = require('./_harness');

describe('T02 Eval 执行断言', function() {
	const plan = { type: 'plan', iteration: 1, action: { type: 'tool', name: 'retrieve' } };

	it('保留 stepsContain 的任一名称、JSON 子串匹配和原失败原因', () => {
		assert.equal(stepsContain([ plan ], [ 'other', 'triev' ]), true);
		assert.equal(stepsContain([ plan ], []), false);
		const result = { output: '', steps: [ plan ] };
		assert.deepEqual(runAssertions(result, { stepsContain: [ 'retrieve' ] }), { pass: true });
		assert.deepEqual(runAssertions(result, { stepsContain: [ 'missing' ] }), {
			pass: false, reason: 'steps missing expected names: missing'
		});
	});

	it('仅有计划时，两种严格断言都失败，即使宽松断言已通过', () => {
		for (const key of [ 'stepsCalled', 'stepsSucceeded' ]) {
			const result = runAssertions({ steps: [ plan ], output: '' }, {
				stepsContain: [ 'retrieve' ], [key]: [ 'retrieve' ]
			});
			assert.equal(result.pass, false);
			assert.ok(result.reason.includes(key));
			assert.ok(result.reason.includes('retrieve'));
		}
	});

	it('忽略同名文本、业务载荷中的伪步骤、名称子串和大小写差异', () => {
		const steps = [
			{ type: 'skill', name: 'retrieve-more', args: { tool: 'retrieve' } },
			{ type: 'tool', name: 'Retrieve', result: { steps: [ { type: 'tool', name: 'retrieve' } ] } },
			{ type: 'observe', observation: 'retrieve' },
			{ type: 'final', name: 'retrieve', output: 'retrieve' }
		];
		assert.equal(stepsContain(steps, [ 'retrieve' ]), true);
		assert.equal(stepsCalled(steps, [ 'retrieve' ]), false);
		assert.equal(stepsSucceeded(steps, [ 'retrieve' ]), false);
	});

	it('逐个核对 Skill 和 Tool，允许空返回值及 JSON 往返，只报告缺失的名称', async () => {
		const { orchestrator } = createOrchestrator({
			agents: { a: {
				skills: [ 'read' ], tools: [ 'write' ],
				script: [ call('skill', 'read', {}), call('tool', 'write', {}), final('done') ]
			} },
			skills: [ { name: 'read', execute: async () => false } ],
			tools: [ { name: 'write', execute: async () => undefined } ]
		});
		const run = await orchestrator.run('a', 'go');
		for (const result of [ run, JSON.parse(JSON.stringify(run)) ]) {
			assert.deepEqual(runAssertions(result, {
				stepsCalled: [ 'read', 'write' ], stepsSucceeded: [ 'write', 'read' ], outputNotEmpty: true
			}), { pass: true });
			for (const key of [ 'stepsCalled', 'stepsSucceeded' ]) {
				assert.deepEqual(runAssertions(result, { [key]: [ 'read', 'archive' ] }), {
					pass: false, reason: `${key}: missing archive`
				});
			}
		}
	});

	it('执行中抛错算调用过，未成功完成', async () => {
		const fail = async () => { throw new Error('failed'); };
		const { orchestrator } = createOrchestrator({
			agents: { a: {
				skills: [ 'read' ], tools: [ 'write' ],
				script: [ call('skill', 'read', {}), call('tool', 'write', {}), final('done') ]
			} },
			skills: [ { name: 'read', execute: fail } ],
			tools: [ { name: 'write', execute: fail } ]
		});
		const run = await orchestrator.run('a', 'go');
		assert.equal(stepsCalled(run.steps, [ 'read', 'write' ]), true);
		for (const name of [ 'read', 'write' ]) {
			assert.equal(stepsSucceeded(run.steps, [ name ]), false);
		}
		assert.equal(runAssertions(run, { stepsCalled: [ 'read' ], stepsSucceeded: [ 'write' ] }).pass, false);
	});

	it('未注册和未声明的操作即使生成执行步骤，也没有调用过', async () => {
		const { orchestrator } = createOrchestrator({
			agents: { a: {
				skills: [ 'read' ], tools: [ 'write' ],
				script: [ call('skill', 'read', {}), call('tool', 'write', {}), call('tool', 'other', {}), final('done') ]
			} }
		});
		const { steps } = await orchestrator.run('a', 'go');
		assert.deepEqual(steps.filter(s => s.error).map(s => s.error.code), [
			'SKILL_NOT_FOUND', 'TOOL_NOT_FOUND', 'UNKNOWN_ACTION'
		]);
		for (const name of [ 'read', 'write', 'other' ]) {
			assert.equal(stepsCalled(steps, [ name ]), false);
			assert.equal(stepsSucceeded(steps, [ name ]), false);
		}
		for (const code of [ 'INVALID_ACTION', 'UNKNOWN_ERROR', 'SKILL_ERROR' ]) {
			assert.equal(stepsCalled([ { type: 'tool', name: 'write', error: { code } } ], [ 'write' ]), false);
		}
	});

	it('递归检查子 Agent，重试成功即可通过，委派自身不算普通工具调用', async () => {
		let attempts = 0;
		const { orchestrator } = createOrchestrator({
			agents: {
				parent: { tools: [ 'invoke_agent' ], script: [ call('tool', 'invoke_agent', { agent: 'child' }), final('ok') ] },
				child: { skills: [ 'read' ], script: [ call('skill', 'read', {}), call('skill', 'read', {}), final('ok') ] }
			},
			tools: [ { name: 'invoke_agent', execute: ({ agent }) => orchestrator.invokeDelegatedAgent(agent, 'go') } ],
			skills: [ { name: 'read', execute: async () => {
				if (++attempts === 1) { throw new Error('retry'); }
				return 'ok';
			} } ]
		});
		const run = await orchestrator.run('parent', 'go');
		assert.equal(attempts, 2);
		assert.equal(stepsCalled(run.steps, [ 'invoke_agent' ]), false);
		assert.equal(stepsCalled(run.steps, [ 'read' ]), true);
		assert.equal(stepsSucceeded([ { type: 'delegation', steps: run.steps } ], [ 'read' ]), true);
	});

	it('空列表不通过，新断言可与已有输出断言组合', () => {
		const run = { steps: [ { type: 'tool', name: 'write' } ], output: '' };
		for (const names of [ [], [ ' ' ] ]) {
			assert.equal(stepsCalled(run.steps, names), false);
			assert.equal(stepsSucceeded(run.steps, names), false);
		}
		assert.deepEqual(runAssertions(run, { stepsCalled: [ 'write' ], outputNotEmpty: true }), {
			pass: false, reason: 'output is empty'
		});
	});
});
