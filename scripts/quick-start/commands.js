const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

function tempRoot(dir) {
	const root = fs.realpathSync(path.join(__dirname, '../..'));
	const base = fs.realpathSync(dir);
	if (base === root || base.startsWith(root + path.sep)) throw new Error('请将 TMPDIR 设在仓库外');
	return base;
}

async function checkPorts() {
	for (const [port, host] of [[8080, '127.0.0.1'], [9002, '0.0.0.0']]) {
		await new Promise((resolve, reject) => {
			const server = net.createServer();
			server.once('error', reject);
			server.listen(port, host, () => server.close(resolve));
		});
	}
}

// npm、nodemon、Vite 及其后代共用本轮创建的进程组。不能按端口或进程名杀服务。
function signalGroup(pid, signal) {
	try {
		process.kill(-pid, signal);
		return true;
	} catch (error) {
		if (error.code === 'ESRCH') return false;
		throw error;
	}
}

function commands(cwd, env, signal) {
	const groups = new Set();

	function run(command, ready) {
		signal.throwIfAborted();
		const [bin, ...args] = command.split(' ');
		console.log('$', command);
		return new Promise((resolve, reject) => {
			const child = spawn(bin, args, { cwd, env, signal, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
			if (child.pid) groups.add(child.pid);
			const timeout = command.startsWith('npm install') ? 300000 : 60000;
			let tail = '';
			const fail = reason => reject(new Error(`${command} ${reason}\n${tail}`));
			const timer = setTimeout(() => fail('超时'), timeout);
			const capture = data => {
				tail = (tail + data).slice(-3000);
				if (ready && tail.includes(ready)) {
					clearTimeout(timer);
					resolve();
				}
				if (tail.includes('[nodemon] app crashed')) fail('启动失败');
			};
			child.stdout.on('data', capture);
			child.stderr.on('data', capture);
			child.on('error', reject);
			child.once('close', (code, reason) => {
				clearTimeout(timer);
				if (ready || code !== 0) return fail('提前退出 ' + (reason || code));
				groups.delete(child.pid);
				resolve();
			});
		});
	}

	function terminate() {
		for (const pid of groups) signalGroup(pid, 'SIGTERM');
	}
	signal.addEventListener('abort', terminate);

	async function stop() {
		if (!groups.size) return;
		terminate();
		for (let i = 0; i < 80 && groups.size; i++) {
			await delay(50);
			for (const pid of groups) {
				if (!signalGroup(pid, i === 40 ? 'SIGKILL' : 0)) groups.delete(pid);
			}
		}
		if (groups.size) throw new Error('进程组未退出 ' + [...groups].join(', '));
		await checkPorts();
		console.log('已回收进程组，8080 和 9002 可用');
	}
	return { run, stop };
}

module.exports = { tempRoot, checkPorts, commands };
