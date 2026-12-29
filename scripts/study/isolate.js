// 候选代码只交给容器内固定程序。宿主只接收有界的 JSON 数据，按独立判据复核。
const assert = require('node:assert/strict');
const { cases } = require('./judge');
const image = 'sha256:fb3e59925bd0d9a0bf78a4c0c387e1753275e94646c4ff650080dfe5cb3574da';
const program = String.raw`
const {code, inputs} = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
let solve;
try { solve = Function('"use strict";\n' + code + '\nreturn solve;')(); } catch {}
const results = inputs.map(args => {
	const before = JSON.stringify(args);
	try {
		const value = solve(...args);
		return { value, unchanged: before === JSON.stringify(args) };
	} catch { return { threw: true }; }
});
console.log(JSON.stringify({syntax: typeof solve !== 'function', results}));
`;

async function isolate(task, code) {
	const { createSandbox } = require('@fsiaonma/elpis/nest');
	const inputs = cases(task);
	const caller = {};
	const sandbox = createSandbox([{
		operation: 'trial', image, command: ['/usr/local/bin/node', '-e', program],
		limits: { timeoutMs: 12000, cpuTimeMs: 3000, memoryMb: 128, maxInputBytes: 49152, maxOutputBytes: 32768 },
		authorize: (ref, actor) => actor === caller && ref === task ? JSON.stringify({ code, inputs }) : null
	}]);
	const { receipt, ok, output } = await sandbox.run({ operation: 'trial', inputRef: task }, caller);
	assert.equal(receipt.cleanup, 'confirmed', receipt.code);
	if (!ok) {
		if (['SANDBOX_OUTPUT_LIMIT', 'SANDBOX_TIMEOUT'].includes(receipt.code)) return { receipt, failure: receipt.code };
		throw new Error(receipt.code);
	}
	let data;
	try { data = JSON.parse(output); } catch { return { receipt, failure: 'invalid' }; }
	if (!Array.isArray(data?.results) || data.results.length !== inputs.length || data.results.some(r => !r || typeof r !== 'object')) {
		return { receipt, failure: 'invalid' };
	}
	return { receipt, results: data.results, failure: data.syntax ? 'syntax' : undefined };
}

module.exports = { isolate, image };
