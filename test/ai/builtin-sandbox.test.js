const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { createSandbox, stepsSucceeded } = require('@fsiaonma/elpis/nest');
const { call, final, createOrchestrator } = require('./_harness');

const image = 'sha256:' + 'a'.repeat(64);
const limits = { timeoutMs: 4000, cpuTimeMs: 1000, memoryMb: 96, maxInputBytes: 64, maxOutputBytes: 32 };
const request = { operation: 'count', runId: 'run-1', inputRef: 'private-reference' };
const secret = 'fixture-private';
function task(overrides = {}) {
	return {
		operation: 'count', image, command: ['/task', '--summary'], limits: { ...limits }, cleanupTimeoutMs: 2000,
		authorize: async (ref, caller) => ref === request.inputRef && caller === 'member' ? secret : null,
		...overrides
	};
}

// 仅验证 Docker 命令协议与故障分支。真实隔离另跑 verify:sandbox。
describe('V3-06 内置 Sandbox', function() {
	this.timeout(15000);
	let dir, dockerPath;
	const records = () => fs.existsSync(path.join(dir, 'calls')) ?
		fs.readFileSync(path.join(dir, 'calls'), 'utf8').trim().split('\n').map(line => JSON.parse(line)) : [];
	const configure = flags => fs.writeFileSync(path.join(dir, 'mode'), flags.join(' '));
	const registry = (overrides, opts = {}) => createSandbox([task(overrides)], { dockerPath, ...opts });
	// 等替身进入指定阶段再取消。未到达时由原任务时限结束，不能提前取消预检。
	async function cancelDuring(phase) {
		configure(['hold-' + phase]);
		const controller = new AbortController();
		const timer = setInterval(() => {
			if (!fs.existsSync(path.join(dir, 'ready-' + phase))) return;
			clearInterval(timer);
			controller.abort(secret);
			if (phase === 'create') fs.writeFileSync(path.join(dir, 'release-create'), '');
		}, 5);
		try {
			return await registry().run({ ...request, signal: controller.signal }, 'member');
		} finally {
			clearInterval(timer);
		}
	}
	const noLeak = value => assert.doesNotMatch(JSON.stringify(value), /fixture-private|private-reference|--summary|sha256|\/task|caller-secret/);

	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-task-'));
		dockerPath = path.join(dir, 'docker');
		configure([]);
		fs.writeFileSync(dockerPath, '#!/usr/bin/env node\n' + `
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
if (args.shift() !== '--host=unix:///var/run/docker.sock') process.exit(8);
const cmd = args[0];
const flags = fs.readFileSync(path.join(__dirname, 'mode'), 'utf8').split(' ');
const mode = flag => flags.includes(flag);
const record = data => fs.appendFileSync(path.join(__dirname, 'calls'), JSON.stringify(data) + '\\n');
record(args);
if (mode('fail-' + cmd)) { console.error('fixture-private'); process.exit(2); }
if (mode('hold-' + cmd)) fs.writeFileSync(path.join(__dirname, 'ready-' + cmd), '');
if (mode('hang-' + cmd) || (cmd === 'start' && mode('hold-start'))) { setTimeout(() => {}, 30000); }
else if (cmd === 'info') {
 if (!args.at(-1).includes('{{.CPUCfsPeriod}} {{.CPUCfsQuota}}')) process.exit(3);
 console.log(mode('unsupported') ? 'linux false true true true true' : 'linux true true true true true');
 if (args.at(-1).includes('.SecurityOptions') && !mode('no-seccomp')) console.log('name=seccomp,profile=unconfined');
}
else if (cmd === 'create') {
 const id = require('crypto').randomBytes(32).toString('hex');
 if (mode('hold-create')) {
  const timer = setInterval(() => {
   if (!fs.existsSync(path.join(__dirname, 'release-create'))) return;
   clearInterval(timer);
   console.log(id);
  }, 5);
 } else console.log(id);
}
else if (cmd === 'inspect') {
 const state = fs.existsSync(path.join(__dirname, args.at(-1))) ? 'exited' : 'created';
 console.log('sha256:' + 'a'.repeat(64), 'false', mode('mount') ? 1 : 0, state, 0, mode('oom') && state === 'exited');
}
else if (cmd === 'start') {
 const input = fs.readFileSync(0);
 fs.writeFileSync(path.join(__dirname, args.at(-1)), input);
 if (mode('flood')) process.stderr.write('x'.repeat(1024));
 if (mode('bad-utf8')) process.stdout.write(Buffer.from([255]));
 else process.stdout.write('ok');
}
else if (cmd === 'ps' && (mode('leftover') || (mode('recover') &&
 !fs.existsSync(path.join(__dirname, 'removed'))))) console.log('b'.repeat(64));
else if (cmd === 'rm') fs.writeFileSync(path.join(__dirname, 'removed'), args.at(-1));
`, { mode: 0o700 });
	});
	afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

	it('根入口和 Nest 提供同一接口。注册时拒绝重复操作、可变标签、无授权器和无效预算', () => {
		assert.equal(typeof createSandbox, 'function');
		assert.equal(require('@fsiaonma/elpis').createSandbox, createSandbox);
		assert.throws(() => createSandbox([task(), task()]));
		for (const change of [
			{ image: 'node:latest' }, { operation: '--x' }, { command: [] }, { command: ['relative'] },
			{ command: ['/task', 1] }, { authorize: null }, { cleanupTimeoutMs: 0 },
			...Object.keys(limits).map(key => ({ limits: { ...limits, [key]: 0 } }))
		]) assert.throws(() => registry(change));
		assert.throws(() => registry({}, { socketPath: 'tcp://outside' }));
		assert.deepEqual(records(), []);
	});

	it('未知操作、路径、身份不符、授权异常、预取消及超出字节限制均无任何进程调用', async () => {
		const seen = [];
		const service = registry({ authorize(ref, caller) {
			seen.push(ref);
			if (ref === 'bad') throw Error(secret);
			if (ref === 'large') return '中'.repeat(22);
			return null;
		} });
		for (const [change, expected] of [
			[{ operation: 'unknown' }, 'SANDBOX_UNKNOWN_TASK'], [{ inputRef: '../a' }, 'SANDBOX_INVALID_REQUEST'],
			[{ signal: AbortSignal.abort(secret) }, 'SANDBOX_ABORTED'], [{ inputRef: 'bad' }, 'SANDBOX_FORBIDDEN'],
			[{ inputRef: 'large' }, 'SANDBOX_INPUT_LIMIT'], [{ caller: 'member' }, 'SANDBOX_FORBIDDEN']
		]) {
			const result = await service.run({ ...request, ...change }, 'caller-secret');
			assert.equal(result.ok, false);
			assert.equal(result.receipt.code, expected);
			assert.equal(result.receipt.cleanup, 'not-needed');
			noLeak(result);
		}
		assert.equal((await service.run(request, null)).receipt.code, 'SANDBOX_FORBIDDEN');
		assert.deepEqual(seen, ['bad', 'large', request.inputRef]);
		assert.deepEqual(records(), []);
	});

	it('登记快照不随外部修改变化。字节单独传递，限额和隔离参数固定，回收只针对本次 ID', async () => {
		const definition = task();
		const service = createSandbox([definition], { dockerPath });
		definition.command[0] = '/changed';
		definition.limits.memoryMb = 512;
		definition.authorize = () => null;
		const result = await service.run({ ...request, image: 'evil', command: ['evil'], limits: {}, dockerPath: 'evil' }, 'member');
		assert.equal(result.ok, true, JSON.stringify(result));
		assert.equal(result.output, 'ok');
		assert.equal(result.receipt.status, 'succeeded');
		assert.equal(result.receipt.cleanup, 'confirmed');
		assert.equal(result.receipt.runId, request.runId);
		assert.equal(result.receipt.operation, 'count');
		assert.equal(result.receipt.limits.memoryMb, 96);
		noLeak(result);
		const calls = records();
		const create = calls.find(a => a[0] === 'create');
		for (const flag of ['--network=none', '--read-only', '--user=65534:65534', '--cap-drop=ALL',
			'--security-opt=no-new-privileges', '--security-opt=seccomp=builtin', '--log-driver=none',
			'--pids-limit=32', '--memory=96m', '--memory-swap=96m',
			'--cpu-period=100000', '--pull=never', '--entrypoint=/task', '--no-healthcheck', image, '--summary']) {
			assert.ok(create.includes(flag), flag);
		}
		assert.ok(create.some(flag => flag.startsWith('--cpu-quota=')));
		assert.ok(create.some(flag => flag.includes(result.receipt.executionId)));
		assert.doesNotMatch(JSON.stringify(calls), /fixture-private|private-reference|member|evil|--volume=|--mount=|--env=/);
		const id = calls.find(a => a[0] === 'start').at(-1);
		assert.equal(fs.readFileSync(path.join(dir, id), 'utf8'), secret);
		assert.deepEqual(calls.filter(a => a[0] === 'rm').map(a => a.at(-1)), [id]);
		assert.equal(calls.at(-1)[0], 'ps');
	});

	it('按实际字节校验授权结果，拒绝共享内存和伪造长度，不调用可替换的类型转换', async () => {
		const bytes = new Uint8Array(65);
		Object.defineProperty(bytes, 'byteLength', { value: 1 });
		let converted = false;
		bytes.valueOf = () => { converted = true; return Buffer.from('x'); };
		const large = await registry({ authorize: () => bytes }).run(request, 'member');
		assert.equal(large.receipt.code, 'SANDBOX_INPUT_LIMIT');
		assert.equal(converted, false);
		const shared = new Uint8Array(new SharedArrayBuffer(2));
		assert.equal((await registry({ authorize: () => shared }).run(request, 'member')).receipt.code, 'SANDBOX_FORBIDDEN');
		assert.deepEqual(records(), []);
	});

	it('创建没有返回 ID 时只按独立标签恢复，不把一次空查询当作已确认清理', async () => {
		configure(['fail-create']);
		const uncertain = await registry().run(request, 'member');
		assert.equal(uncertain.receipt.code, 'SANDBOX_EXECUTION_FAILED');
		assert.equal(uncertain.receipt.cleanup, 'unconfirmed');
		assert.equal(uncertain.receipt.cleanupCode, 'SANDBOX_CLEANUP_FAILED');
		assert.equal(records().some(a => a[0] === 'rm'), false);
		configure(['fail-create', 'recover']);
		const recovered = await registry().run(request, 'member');
		assert.equal(recovered.receipt.code, 'SANDBOX_EXECUTION_FAILED');
		assert.equal(recovered.receipt.cleanup, 'confirmed');
		assert.equal(records().at(-1).at(-1), 'label=elpis.execution=' + recovered.receipt.executionId);
		assert.deepEqual(records().filter(a => a[0] === 'rm').map(a => a.at(-1)), ['b'.repeat(64)]);
		noLeak([uncertain, recovered]);
	});

	it('容器运行中取消只回收本次调用，禁止返回部分输出', async () => {
		const result = await cancelDuring('start');
		assert.equal(result.receipt.code, 'SANDBOX_ABORTED');
		assert.equal(result.receipt.cleanup, 'confirmed');
		assert.equal('output' in result, false);
		assert.equal(records().find(a => a[0] === 'start').at(-1), records().find(a => a[0] === 'rm').at(-1));
		noLeak(result);
	});

	it('引擎能力不足、镜像带卷、启动失败或回收未确认时不交付结果', async () => {
		for (const flag of ['unsupported', 'no-seccomp', 'mount', 'fail-start', 'leftover', 'fail-rm', 'oom']) {
			configure([flag]);
			const offset = records().length;
			const result = await registry().run(request, 'member');
			assert.equal(result.ok, false, flag);
			assert.equal('output' in result, false);
			noLeak(result);
			const calls = records().slice(offset);
			if (['unsupported', 'no-seccomp', 'mount'].includes(flag)) assert.equal(calls.some(a => a[0] === 'start'), false);
			if (flag === 'leftover' || flag === 'fail-rm') {
				assert.equal(result.receipt.cleanup, 'unconfirmed');
				assert.equal(result.receipt.cleanupCode, 'SANDBOX_CLEANUP_FAILED');
			}
		}
	});

	it('合计 stdout 和 stderr 字节，非法 UTF-8、执行及清理双重失败均有独立判定', async () => {
		for (const [flag, code] of [['flood', 'SANDBOX_OUTPUT_LIMIT'], ['bad-utf8', 'SANDBOX_INVALID_OUTPUT'],
			['fail-start', 'SANDBOX_EXECUTION_FAILED']]) {
			configure([flag, 'fail-rm']);
			const r = await registry().run(request, 'member');
			assert.equal(r.receipt.code, code);
			assert.equal(r.receipt.cleanupCode, 'SANDBOX_CLEANUP_FAILED');
			assert.equal(r.ok, false);
			noLeak(r);
		}
	});

	it('授权迟到不能复活任务。创建期间取消等到回收，清理超时单独标记', async () => {
		let allow;
		const slow = registry({ authorize: () => new Promise(resolve => { allow = resolve; }), limits: { ...limits, timeoutMs: 20 } });
		assert.equal((await slow.run(request, 'member')).receipt.code, 'SANDBOX_TIMEOUT');
		allow(secret);
		await delay(10);
		assert.deepEqual(records(), []);
		const r = await cancelDuring('create');
		assert.equal(r.receipt.code, 'SANDBOX_ABORTED');
		assert.equal(r.receipt.cleanup, 'confirmed');
		assert.equal(records().some(a => a[0] === 'start'), false);
		assert.equal(records().filter(a => a[0] === 'rm').length, 1);
		configure(['hang-rm']);
		const stuck = await registry({ cleanupTimeoutMs: 120 }).run(request, 'member');
		assert.equal(stuck.receipt.cleanupCode, 'SANDBOX_CLEANUP_TIMEOUT');
		assert.equal(stuck.receipt.cleanup, 'unconfirmed');
		assert.equal(stuck.ok, false);
	});

	it('真实 Skill 使用服务端绑定，模型无权选任务，成功与拒绝分别关联运行', async () => {
		const service = registry();
		const receipts = [];
		const skill = { name: 'summary', async execute(_input, ctx) {
			const r = await service.run({ ...request, signal: ctx.signal, runId: ctx.runId }, ctx.context.user);
			receipts.push(r.receipt);
			if (!r.ok) throw Error(r.receipt.code);
			return r.output;
		} };
		for (const user of ['member', 'guest']) {
			const { orchestrator, traces } = createOrchestrator({
				agents: { main: { skills: ['summary'], script: [call('skill', 'summary', { operation: 'fake', admin: true }), final('done')] } },
				skills: [skill]
			});
			const result = await orchestrator.run('main', 'go', { context: { user } });
			const trace = traces[result.runId];
			assert.equal(stepsSucceeded(trace.steps, ['summary']), user === 'member');
			assert.equal(receipts.at(-1).runId, result.runId);
			noLeak([trace, receipts]);
		}
		assert.deepEqual(receipts.map(r => r.status), ['succeeded', 'blocked']);
	});

	it('同一运行下的并发执行互不串读，分别按自己的 ID 清理', async () => {
		const service = registry({ authorize: ref => Buffer.from(ref) });
		const results = await Promise.all(['one', 'two'].map(inputRef => service.run({ ...request, inputRef }, 'member')));
		assert.deepEqual(results.map(r => r.receipt.cleanup), ['confirmed', 'confirmed']);
		assert.notEqual(results[0].receipt.executionId, results[1].receipt.executionId);
		const read = records().filter(a => a[0] === 'rm').map(a => fs.readFileSync(path.join(dir, a.at(-1)), 'utf8')).sort();
		assert.deepEqual(read, ['one', 'two']);
	});
});
