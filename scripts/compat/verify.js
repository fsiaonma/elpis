const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createHash } = require('node:crypto');
const { snapshot, read, target, checkWeb, missingTests } = require('./projects');

function runCommand(bin, args, { cwd, env, log, timeout }) {
	return new Promise((resolve, reject) => {
		const fd = fs.openSync(log, 'w', 0o600);
		let child;
		try {
			child = spawn(bin, args, { cwd, env, detached: true, stdio: ['ignore', fd, fd] });
		} finally {
			fs.closeSync(fd);
		}
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			// 包括 npm 间接启动的编译器、测试服务器和浏览器。
			try { process.kill(-child.pid, 'SIGKILL'); } catch { /* 已退出 */ }
		}, timeout);
		child.once('error', reject);
		child.once('close', (code, signal) => {
			clearTimeout(timer);
			resolve({ code, signal, timedOut });
		});
	});
}

function environment(temp, cache) {
	const home = path.join(temp, 'home');
	fs.mkdirSync(home);
	const bin = path.dirname(process.execPath);
	const browserCache = process.platform === 'darwin' ? 'Library/Caches' : '.cache';
	return {
		PATH: [bin, '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin', '/usr/sbin', '/sbin'].join(path.delimiter),
		HOME: home, TMPDIR: temp, LANG: 'en_US.UTF-8', CI: 'true', NO_COLOR: '1',
		PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), browserCache, 'ms-playwright'),
		npm_config_cache: cache, npm_config_logs_dir: path.join(temp, 'npm-logs'),
		npm_config_offline: 'true', npm_config_ignore_scripts: 'true',
		npm_config_audit: 'false', npm_config_fund: 'false', npm_config_update_notifier: 'false',
	};
}

function verdict(candidate, baseline) {
	if (candidate.status === 'pass') return 'pass';
	if (!baseline) return 'unconfirmed';
	if (baseline.status === 'pass') return 'regression';
	const signatures = result => result.steps.filter(s => s.status === 'fail')
		.map(s => s.signature && [s.name, s.signature]);
	const failures = signatures(candidate);
	if (failures.length && failures.every(Boolean) && JSON.stringify(failures) === JSON.stringify(signatures(baseline))) {
		return 'same-failures';
	}
	return 'both-failed';
}

function diagnostics(log) {
	const counts = {};
	for (const m of log.matchAll(/^(?:#|ℹ) (tests|pass|fail|skipped|cancelled|todo) (\d+)\s*$/gm)) {
		counts[m[1]] = Number(m[2]);
	}
	const result = { counts };
	const errors = log.match(/^.*error TS\d+:.*$/gm) || [];
	const cases = [...log.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map(m => m[1]);
	if (errors.length) result.errors = errors.length;
	// 对照相同失败名称与编译诊断。跳过只有退出码或 TAP 不完整的错误。
	if ((errors.length && !counts.tests) || (cases.length && cases.length === counts.fail && !counts.cancelled)) {
		result.signature = createHash('sha256').update(JSON.stringify([errors.sort(), cases.sort()])).digest('hex');
	}
	return result;
}

async function verify(project, candidate, options) {
	const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-check-')));
	const dir = path.join(temp, 'app');
	const prefix = project.name + (candidate ? '-candidate-' : '-baseline-');
	const steps = [];
	const skip = (name, reason) => steps.push({ name, status: 'skip', reason });
	let env;
	async function step(name, work) {
		const record = { name, status: 'pass' };
		steps.push(record);
		const start = Date.now();
		const file = prefix + name.replace(/:/g, '-') + '.log';
		const log = path.join(options.out, file);
		try {
			const run = async (bin, args, cwd = dir) => {
				const result = await runCommand(bin, args, { cwd, env, log, timeout: options.timeout });
				if (result.timedOut) throw new Error('超时');
				if (project.tests.includes(name) || name === 'compile-tests') {
					Object.assign(record, diagnostics(fs.readFileSync(log, 'utf8')));
					if (record.counts.tests === 0) throw new Error('测试脚本未发现任何用例');
				}
				if (result.code !== 0) throw new Error('退出 ' + (result.signal || result.code));
				if (!candidate && name === 'smoke' && fs.readFileSync(log, 'utf8').includes('COMPAT_NO_LEGACY_JOB')) {
					record.status = 'skip';
					record.reason = '入口已加载，旧版无 jobStart';
				}
			};
			await work(run, record);
			fs.rmSync(log, { force: true });
			return true;
		} catch (error) {
			record.status = 'fail';
			record.reason = error.message.replaceAll(temp, '<temp>');
			if (fs.existsSync(log)) record.log = file;
			return false;
		} finally {
			record.ms = Date.now() - start;
		}
	}
	try {
		const installed = await step('install', async (run, record) => {
			env = environment(temp, options.cache);
			snapshot(project.dir, dir);
			const pkgFile = path.join(dir, 'package.json');
			const pkg = read(pkgFile);
			const lockFile = path.join(dir, 'package-lock.json');
			if (!read(lockFile).packages) throw new Error('需要 npm v2/v3 锁文件');
			if (candidate) {
				fs.copyFileSync(candidate.file, path.join(temp, 'candidate.tgz'));
				pkg[project.section][target] = 'file:../candidate.tgz';
				fs.writeFileSync(pkgFile, JSON.stringify(pkg));
			}
			await run('npm', [candidate ? 'install' : 'ci', '--include=dev', '--offline', '--ignore-scripts']);
			const dep = path.join(dir, 'node_modules', target);
			if (fs.realpathSync(dep) !== dep) throw new Error('安装目录仍指向链接');
			const actual = read(path.join(dep, 'package.json'));
			record.version = actual.version;
			const locked = read(lockFile).packages['node_modules/' + target];
			if (actual.name !== target || actual.version !== (candidate?.version || project.locked) ||
				(candidate && (!candidate.integrity || locked?.integrity !== candidate.integrity))) {
				throw new Error('实际安装版本或归档完整性与目标不符');
			}
		});
		const builds = project.build;
		if (!installed) {
			for (const name of ['smoke', ...builds, ...project.tests]) skip(name, '安装未通过');
		} else {
			await step('smoke', async run => {
				const smoke = fs.mkdtempSync(path.join(dir, '.compat-'));
				fs.copyFileSync(path.join(__dirname, 'smoke.js'), path.join(smoke, 'smoke.js'));
				await run(process.execPath, ['smoke.js', candidate ? 'candidate' : 'baseline'], smoke);
				fs.rmSync(smoke, { recursive: true, force: true });
			});
			let built = true;
			for (const name of builds) {
				if (!built) { skip(name, '前序构建失败'); continue; }
				built = await step(name, async (run, record) => {
					await run('npm', ['run', name]);
					if (project.web && name === builds.at(-1)) record.templates = checkWeb(dir);
				});
			}
			const script = project.tests.includes('test') && read(path.join(dir, 'package.json')).scripts.test;
			const missing = built && script && missingTests(dir, script);
			if (missing?.length) {
				// 部分项目用生产 tsconfig 编译，随后却让 Node 在 dist/ 查找测试。
				await step('compile-tests', async (run, record) => {
					record.files = missing.length;
					const config = path.join(dir, 'tsconfig.compat.json');
					fs.writeFileSync(config, JSON.stringify({ extends: './tsconfig.json', include: missing, exclude: [] }));
					await run(process.execPath, ['node_modules/typescript/bin/tsc', '-p', config]);
				});
			}
			for (const name of project.tests) {
				if (!built) skip(name, '构建失败');
				else await step(name, async run => {
					await run('npm', ['run', name]);
					if (name === 'test' && missingTests(dir, script).length) throw new Error('仍有未编译的 TypeScript 测试');
				});
			}
		}
		if (!builds.length) skip('build', '无已识别构建脚本');
		if (!project.tests.length) skip('test', '无测试脚本');
		return { status: steps.some(s => s.status === 'fail') ? 'fail' : 'pass', steps };
	} finally {
		fs.rmSync(temp, { recursive: true, force: true, maxRetries: 3 });
	}
}

module.exports = { verify, verdict, runCommand, diagnostics, environment };
