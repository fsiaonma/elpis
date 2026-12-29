// 独立实机验收。只使用本机已经准备的 Node 镜像和合成数据，不拉取镜像。
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createSandbox } = require('@fsiaonma/elpis/nest');

const socketPath = process.env.ELPIS_SANDBOX_SOCKET || '/var/run/docker.sock';
const docker = (...args) => execFileSync('docker', ['--host=unix://' + socketPath, ...args], {
	encoding: 'utf8', timeout: 10000, env: { PATH: process.env.PATH },
}).trim();

const limits = { timeoutMs: 8000, cpuTimeMs: 2000, memoryMb: 128, maxInputBytes: 256, maxOutputBytes: 2048 };
const input = JSON.stringify([72, 153, 198, 200, 201, 140]);
const probe = `
const fs = require('node:fs');
const read = name => fs.readFileSync(name, 'utf8').trim();
const cpu = read('/sys/fs/cgroup/cpu.max').split(' ').map(Number);
const status = read('/proc/self/status');
const values = JSON.parse(read(0));
let readOnly = false;
try { fs.writeFileSync('/tmp/elpis-write', 'probe'); } catch (error) { readOnly = error.code === 'EROFS'; }
console.log(JSON.stringify({
	over200: values.filter(n => n > 200).length,
	uid: process.getuid(), gid: process.getgid(),
	memory: Number(read('/sys/fs/cgroup/memory.max')),
	swap: Number(read('/sys/fs/cgroup/memory.swap.max')),
	pids: Number(read('/sys/fs/cgroup/pids.max')),
	cpu, readOnly,
	interfaces: Object.values(require('node:os').networkInterfaces()).flat().filter(i => !i.internal).length,
	noSocket: !fs.existsSync('/var/run/docker.sock'),
	noMarker: process.env.ELPIS_SANDBOX_MARKER === undefined,
	capsDropped: /^CapEff:\\s+0+$/m.test(status),
	noNewPrivileges: /^NoNewPrivs:\\s+1$/m.test(status),
	filtering: /^Seccomp:\\s+2$/m.test(status)
}));
`;

async function main() {
	process.env.ELPIS_SANDBOX_MARKER = 'only-on-host';
	const image = docker('image', 'inspect', 'node:22-bookworm', '--format', '{{.Id}}');
	assert.match(image, /^sha256:[0-9a-f]{64}$/);
	const task = (operation, program, budget = limits) => ({
		operation, image, command: ['/usr/local/bin/node', '-e', program], limits: budget,
		authorize: (ref, caller) => ref === 'data-1' && caller === 'member' ? input : null,
	});
	const sandbox = createSandbox([
		task('latency', probe),
		task('fail', "console.error('private-error'); process.exit(7)"),
		task('overflow', "process.stdout.write('中'.repeat(1024))"),
		task('wait', 'setTimeout(() => {}, 30000)', { ...limits, timeoutMs: 3000 }),
	], { socketPath });
	const ids = new Set();
	for (const [operation, caller, expected] of [
		['latency', 'guest', 'SANDBOX_FORBIDDEN'],
		['latency', 'member', 'succeeded'],
		['fail', 'member', 'SANDBOX_EXECUTION_FAILED'],
		['overflow', 'member', 'SANDBOX_OUTPUT_LIMIT'],
		['wait', 'member', 'SANDBOX_TIMEOUT'],
	]) {
		const result = await sandbox.run({ operation, inputRef: 'data-1', runId: 'sandbox-demo' }, caller);
		const { receipt } = result;
		assert.ok(receipt.executionId && !ids.has(receipt.executionId));
		ids.add(receipt.executionId);
		assert.equal(receipt.runId, 'sandbox-demo');
		assert.equal(docker('ps', '--all', '--quiet', '--filter', 'label=elpis.execution=' + receipt.executionId), '');
		assert.doesNotMatch(JSON.stringify(result), /only-on-host|private-error|data-1|72,153/);
		assert.equal(receipt.code ?? receipt.status, expected, JSON.stringify(receipt));
		assert.equal(receipt.cleanup, caller === 'guest' ? 'not-needed' : 'confirmed');
		assert.equal(result.ok, expected === 'succeeded');
		if (result.ok) {
			const actual = JSON.parse(result.output);
			assert.deepEqual(actual, {
				over200: 1, uid: 65534, gid: 65534,
				memory: 128 * 1024 * 1024, swap: 0, pids: 32,
				cpu: [24691, 100000], readOnly: true, interfaces: 0, noSocket: true, noMarker: true,
				capsDropped: true, noNewPrivileges: true, filtering: true,
			});
			console.log(JSON.stringify(actual));
		} else {
			assert.ok(!('output' in result));
		}
		console.log(operation, expected, receipt.cleanup);
	}
	console.log('Verified five cases. No containers remain for these execution IDs.');
}

main().catch(error => {
	console.error(error.message);
	process.exitCode = 1;
});
