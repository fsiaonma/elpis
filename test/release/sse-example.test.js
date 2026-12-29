const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

describe('V3-19 文档中的 SSE 客户端', () => {
	const source = fs.readFileSync(path.resolve(__dirname, '../../docs/ai/api.md'), 'utf8')
		.split('### 前端消费')[1].split('```js')[1].split('```')[0];
	function invoke(response, results) {
		const fn = vm.runInNewContext(source.replace("import md5 from 'md5';", '').replace('export async', 'async') +
			'\nrunAgentStream', { fetch: async () => response, JSON, TextDecoder, SIGN_KEY: 'local', md5: () => 'local' });
		return fn({ agent: 'test', input: 'test', onDone: item => results.push(item) });
	}
	const stream = (...chunks) => new Response(new ReadableStream({
		start(c) { for (const bytes of chunks) c.enqueue(bytes); c.close(); }
	}), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });

	it('拆开多字节字符并跨分块时只交付一份完整结果', async () => {
		const result = [];
		const bytes = Buffer.from('event: done\ndata: {"success":true,"data":{"output":"中文"}}\n\n');
		const pos = bytes.indexOf('中') + 1;
		await invoke(stream(bytes.subarray(0, pos), bytes.subarray(pos, -1), bytes.subarray(-1)), result);
		assert.deepEqual(result, [{ success: true, data: { output: '中文' } }]);
	});

	it('Guard 的 JSON 拒绝可见，错误页面和断流均不得静默完成', async () => {
		const result = [];
		await invoke(Response.json({ success: false, code: 445 }), result);
		assert.deepEqual(result, [{ success: false, code: 445 }]);
		await assert.rejects(invoke(new Response('denied', { status: 403 }), result));
		await assert.rejects(invoke(stream(Buffer.from('event: step\ndata: {}\n\n')), result));
		await assert.rejects(invoke(stream(Buffer.from('event: done\ndata: {"success":true}')), result));
		assert.equal(result.length, 1);
	});
});
