const assert = require('assert');
const { observeToolResult } = require('../../dist/ai/runtime/langgraph/compact-tool-result');
const { call, final, createOrchestrator, toolMessages } = require('./_harness');

const longLine = 'const answer = computeTheAnswerFromManyInputs(first, second, third, fourth);';
const fileContent = Array.from({ length: 80 }, (_, i) => `${i + 1}| ${longLine}`).join('\n');

describe('E1 工具结果压缩规则可配置', function() {
	it('不配置时沿用原规则：超过 60 字符的字符串只留前 40 个字符', () => {
		const text = observeToolResult(true, { content: longLine }, undefined);
		assert.deepStrictEqual(JSON.parse(text), {
			ok: true,
			result: { content: `${longLine.slice(0, 40)}…` }
		});
		assert.strictEqual(text, observeToolResult(true, { content: longLine }, undefined, undefined));
		assert.strictEqual(text, observeToolResult(true, { content: longLine }, undefined, {}));
	});

	it('不配置时沿用原规则：整体超过 2400 字符只保留 id', () => {
		const rows = Array.from({ length: 8 }, (_, i) => {
			const row = { name: `row-${i}` };
			for (let k = 0; k < 10; ++k) { row[`field${k}`] = 'x'.repeat(50); }
			return row;
		});
		const parsed = JSON.parse(observeToolResult(true, rows, undefined));
		assert.strictEqual(parsed.note, '结果过长，只保留下一个 tool 要用的 id');
	});

	it('compact: false 原样回填', () => {
		const result = { path: 'src/a.ts', content: fileContent, description: 'kept', raw_text: 'kept' };
		assert(fileContent.length > 2400);
		const text = observeToolResult(true, result, undefined, { compact: false });
		assert.deepStrictEqual(JSON.parse(text), { ok: true, result });
	});

	it('compact: false 加 maxPayloadLength：超出时截断并标明', () => {
		const text = observeToolResult(true, { content: fileContent }, undefined, {
			compact: false,
			maxPayloadLength: 500
		});
		const parsed = JSON.parse(text);
		assert.strictEqual(parsed.ok, true);
		assert.strictEqual(parsed.truncated, true);
		assert.strictEqual(parsed.result.length, 500);
		assert(parsed.result.indexOf('1| const answer') > -1);
	});

	it('maxTextLength 放宽单个字符串上限，其余压缩规则不变', () => {
		const text = observeToolResult(true, { content: longLine, tail: 'y'.repeat(300), raw_text: 'dropped' }, undefined, {
			maxTextLength: 200
		});
		assert.deepStrictEqual(JSON.parse(text), {
			ok: true,
			result: { content: longLine, tail: `${'y'.repeat(200)}…` }
		});
	});

	it('maxPayloadLength 放宽整体上限', () => {
		const result = { content: 'z'.repeat(3000) };
		const options = { maxTextLength: 5000 };
		assert(JSON.parse(observeToolResult(true, result, undefined, options)).note);
		assert.deepStrictEqual(
			JSON.parse(observeToolResult(true, result, undefined, { ...options, maxPayloadLength: 10000 })),
			{ ok: true, result }
		);
	});

	it('非法的上限取值被忽略，回到默认规则', () => {
		const expected = observeToolResult(true, { content: longLine }, undefined);
		[ 0, -1, NaN, '200' ].forEach(value => {
			assert.strictEqual(
				observeToolResult(true, { content: longLine }, undefined, { maxTextLength: value, maxPayloadLength: value }),
				expected
			);
		});
	});

	it('失败结果不受配置影响', () => {
		const error = { code: 'SKILL_ERROR', message: 'm'.repeat(100) };
		assert.strictEqual(
			observeToolResult(false, undefined, error, { compact: false, maxTextLength: 500 }),
			observeToolResult(false, undefined, error)
		);
	});

	it('运行中：Skill 与 Tool 定义上的 result 配置决定模型看到的内容', async () => {
		const { orchestrator, planCalls } = createOrchestrator({
			agents: {
				reader: {
					skills: [ 'read-raw', 'read-default' ],
					tools: [ 'tool-raw' ],
					script: [
						call('skill', 'read-raw', {}),
						call('skill', 'read-default', {}),
						call('tool', 'tool-raw', {}),
						final('done')
					]
				}
			},
			skills: [
				{ name: 'read-raw', description: '', inputSchema: {}, result: { compact: false }, execute: async () => ({ content: fileContent }) },
				{ name: 'read-default', description: '', inputSchema: {}, execute: async () => ({ content: longLine }) }
			],
			tools: [
				{ name: 'tool-raw', description: '', inputSchema: {}, result: { compact: false }, execute: async () => ({ content: fileContent }) }
			]
		});

		const result = await orchestrator.run('reader', 'go');
		assert.strictEqual(result.output, 'done');

		const seen = toolMessages(planCalls[3]).map(item => JSON.parse(item));
		assert.strictEqual(seen[0].result.content, fileContent);
		assert.strictEqual(seen[1].result.content, `${longLine.slice(0, 40)}…`);
		assert.strictEqual(seen[2].result.content, fileContent);

		// 步骤里记录的字段与原先一致，不带内部的配置项
		const skillStep = result.steps.find(step => step.type === 'skill' && step.name === 'read-raw');
		assert.deepStrictEqual(
			Object.keys(skillStep).sort(),
			[ 'args', 'endedAt', 'error', 'iteration', 'name', 'node', 'result', 'startedAt', 'type' ]
		);
	});
});
