const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '../..');
const localFiles = [
	'app/pages/dashboard/.env.local', 'app/public/static/.env', 'app/vite/config.local.js',
	'app/config/config.local.ts', 'app/ai/__tests__/example.ts',
	'app/vite/plugins/example.test.js', 'app/ai/example.test.ts', 'app/ai/example.spec.ts',
];

function writer(dir) {
	return (name, body) => {
		const file = path.join(dir, name);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, body);
	};
}

describe('本地 npm 归档', function() {
	this.timeout(60000);
	let temp;
	let consumer;
	let installed;

	it('V3-08 发布复验须显式指定归档，拒绝缺失或远端输入', () => {
		for (const args of [[], ['https://example.invalid/elpis.tgz'], ['package.json']]) {
			const result = spawnSync(process.execPath, [path.join(root, 'scripts/verify-release.js'), ...args],
				{ cwd: root, encoding: 'utf8', timeout: 3000 });
			assert.equal(result.status, 2);
			assert.match(result.stderr, /verify:release/);
		}
	});

	before(() => {
		temp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-pack-'));
		const source = path.join(temp, 'source');
		consumer = path.join(temp, 'consumer');
		installed = path.join(consumer, 'node_modules/@fsiaonma/elpis');
		fs.mkdirSync(installed, { recursive: true });
		fs.mkdirSync(source);
		// 两个项目共用锁文件安装的第三方依赖，消费端只从解包目录加载 Elpis。
		fs.symlinkSync(fs.realpathSync(path.join(root, 'node_modules')), path.join(temp, 'node_modules'), 'junction');
		for (const file of [
			'package.json', 'index.js', 'index.d.ts', 'nest.js', 'nest.d.ts', 'README.md', 'README.zh-CN.md',
			'CHANGELOG.md', 'docs/guide/upgrade-2.2.md',
			'LICENSE', 'app', 'config/config.default.js', 'model/index.js', 'tsconfig.json', 'tsconfig.build.json',
			'nest-cli.json', '.gitignore',
		]) {
			fs.cpSync(path.join(root, file), path.join(source, file), { recursive: true });
		}
		for (const file of ['scripts/release-content.js', 'scripts/compat/candidate-archive.js',
			'sdd/part5-ai-engineering/dx/github.json', 'sdd/part5-ai-engineering/dx/release-3.1.1.md', 'docs/index.html',
			'docs/guide/quick-start.md', 'docs/en/index.html']) {
			if (fs.existsSync(path.join(root, file))) fs.cpSync(path.join(root, file), path.join(source, file));
		}
		const write = writer(source);
		for (const file of ['docs/assets/favicon.svg', 'docs/guide/upgrade-3.0.md', 'docs/guide/ai-maintenance.md',
			'docs/guide/benchmark-3.0.md', 'examples/stock', 'DEVELOPMENT.md', 'starter', 'skills',
			'docs/guide/crud.md', 'docs/guide/assistant.md', 'docs/guide/first-agent.md', 'docs/guide/capability-reference.md']) {
			if (fs.existsSync(path.join(root, file))) fs.cpSync(path.join(root, file), path.join(source, file), { recursive: true });
		}
		for (const file of [
			'config/config.local.js', 'app/.env.local', 'app/public/dist/business.js',
			'.elpis/traces/fixture.json', 'test/fixture.js', 'sdd/fixture.md', 'elpis-codex-handoff.md',
			'examples/stock/elpis.impact.json', 'examples/stock/.elpis/run.json', 'examples/stock/.env',
			'examples/stock/src/private.js', 'skills/elpis-security/private.txt',
			...localFiles,
		]) {
			write(file, file.endsWith('.ts') ? 'export const fixture = true;' : 'fixture');
		}
		execFileSync('npm', ['pack', '--silent', '--offline', '--cache', path.join(temp, 'cache')], { cwd: source });
		const archive = fs.readdirSync(source).find(file => file.endsWith('.tgz'));
		execFileSync('tar', ['-xzf', path.join(source, archive), '-C', installed, '--strip-components=1']);
		fs.copyFileSync(path.join(__dirname, 'consumer.ts'), path.join(consumer, 'consumer.ts'));
	});

	after(() => {
		if (temp) fs.rmSync(temp, { recursive: true, force: true });
	});

	it('npm 归档不含示例应用、业务验收器或安装钩子', () => {
		assert.ok(!fs.existsSync(path.join(installed, 'examples')), 'examples/');
		assert.deepEqual(fs.readdirSync(path.join(installed, 'starter')).sort(), ['skills.cjs', 'start.cjs']);
		const { scripts } = require(path.join(installed, 'package.json'));
		for (const name of ['preinstall', 'install', 'postinstall']) assert.ok(!scripts[name], name);
		for (const file of fs.readdirSync(installed, { recursive: true })) {
			if (/\.(?:[cm]?js|ts|vue|json|map|html)$/.test(file)) {
				const code = fs.readFileSync(path.join(installed, file), 'utf8');
				assert.doesNotMatch(code, /stock\.read|hello\.read|A1 库存|shop-lab|read-stock|src\/stock/, file);
			}
			if (file.startsWith('starter/')) {
				assert.doesNotMatch(fs.readFileSync(path.join(installed, file), 'utf8'), /examples\/|库存/, file);
			}
			if (file.endsWith('.md') && file !== 'CHANGELOG.md') {
				assert.doesNotMatch(fs.readFileSync(path.join(installed, file), 'utf8'),
					/node_modules\/@fsiaonma\/elpis\/examples\//, file);
			}
		}
	});

	for (const mode of ['web', 'agent']) {
		it('从归档初始化 ' + mode + ' 只生成项目元数据和开发指引', () => {
			const name = 'blank-' + mode;
			const cwd = path.join(consumer, name);
			const start = (...flags) => JSON.parse(execFileSync(process.execPath,
				[path.join(installed, 'starter/start.cjs'), mode, name, ...flags], { cwd: consumer, encoding: 'utf8' }));
			const expected = ['.gitignore', 'AGENTS.md', 'package.json', 'sdd/README.md'];
			assert.deepEqual(start().files.sort(), expected);
			assert.ok(!fs.existsSync(cwd));
			assert.deepEqual(start('--write').files.sort(), expected);
			const list = fs.readdirSync(cwd, { recursive: true }).filter(f => fs.statSync(path.join(cwd, f)).isFile());
			assert.deepEqual(list.sort(), expected);
			const pkg = require(path.join(cwd, 'package.json'));
			assert.equal(pkg.dependencies['@fsiaonma/elpis'], require('../../package.json').version);
			assert.ok(!pkg.scripts);
			for (const file of list) assert.doesNotMatch(fs.readFileSync(path.join(cwd, file), 'utf8'),
				/stock\.read|hello\.read|库存|shop-lab|read-stock|examples\//);
		});
	}

	for (const [mode, id] of [['web', 'hello.read'], ['agent', 'stock.read']]) {
		it('CA-19 ' + mode + ' 仓库示例生成 SDD 并用归档验证，规则变化使快照过期，任务记录可独立交接', () => {
			const name = 'sample-' + mode;
			const cwd = path.join(consumer, name);
			const start = (...flags) => JSON.parse(execFileSync(process.execPath,
				[path.join(root, 'examples/starter/start.cjs'), mode, name, ...flags], { cwd: consumer, encoding: 'utf8' }));
			const preview = start();
			assert.ok(!fs.existsSync(cwd));
			const dir = 'sdd/001-' + id.replace('.', '-');
			for (const file of ['sdd/README.md', ...['spec','plan','tasks'].map(s => dir + '/' + s + '.md')]) {
				assert.ok(preview.files.includes(file), file);
			}
			assert.deepEqual(start('--write').files, preview.files);
			const read = file => fs.readFileSync(path.join(cwd, file), 'utf8');
			const [def] = JSON.parse(read('elpis.capabilities.json'));
			assert.equal(def.id, id);
			assert.equal(def.rules, dir + '/spec.md');
			assert.ok(read('AGENTS.md').includes('sdd/README.md'));
			assert.ok(read('sdd/README.md').includes(dir.slice(4) + '/tasks.md'));
			assert.ok(read('README.md').includes(def.rules));
			const spec = read(def.rules);
			const plan = read(dir + '/plan.md');
			const tasks = read(dir + '/tasks.md');
			assert.ok(spec.includes(def.contract) && plan.includes(def.implementation));
			assert.ok(tasks.includes('npm run verify:' + id) && tasks.includes(def.verify));
			assert.doesNotMatch(tasks, /\[x\]/i);
			assert.match(spec, mode === 'web' ? /445/ : /成本只留在服务端/);
			const conditions = text => [...new Set(text.match(/AC-\d+/g))].sort();
			assert.deepEqual(conditions(spec), ['AC-01','AC-02','AC-03']);
			assert.deepEqual(conditions(tasks), conditions(spec));
			for (const file of ['sdd/README.md',def.rules,dir + '/plan.md',dir + '/tasks.md']) {
				for (const [,link] of read(file).matchAll(/\]\(([^)]+)\)/g)) {
					assert.ok(fs.statSync(path.resolve(cwd,path.dirname(file),link)).isFile(),link);
				}
			}
			const cli = (args, status = 0) => {
				const result = spawnSync(process.execPath, [path.join(installed, 'dist/cli.js'), 'capability', ...args], { cwd, encoding: 'utf8' });
				assert.equal(result.status, status, result.stderr || result.stdout);
				return JSON.parse(result.stdout);
			};
			assert.equal(cli(['verify', id]).acceptance, 'not-run');
			const snapshot = cli(['snapshot']);
			assert.ok(snapshot.items[0].knowledge.some(note => note.category === 'business_rule'));
			writer(cwd)('elpis.impact.json', JSON.stringify(snapshot));
			writer(cwd)(dir + '/tasks.md', tasks + '\nT-01 仍待验证\n');
			assert.equal(cli(['impact', id, '--strict']).impact.state, 'matched');
			writer(cwd)(def.rules, spec + '\n新约束要求重新审核\n');
			assert.equal(cli(['impact', id, '--strict'], 3).impact.state, 'stale');
			assert.deepEqual(JSON.parse(read('elpis.impact.json')), snapshot);
		});
	}

	it('CA-04/10 独立归档支持创建和面试进度三类错误回归', function() {
		const stage = path.join(consumer, 'handoff');
		fs.mkdirSync(stage);
		execFileSync(process.execPath, [path.join(installed, 'starter/start.cjs'), 'web', 'sample', '--write'], { cwd: stage });
		assert.ok(fs.existsSync(path.join(stage, 'sample/AGENTS.md')));
		for (const file of ['interview-test.cjs', 'interview.cjs']) {
			fs.copyFileSync(path.join(root, 'sdd/part5-ai-engineering/coding-agent/lab', file), path.join(stage, file));
		}
		const output = execFileSync(process.execPath, ['interview-test.cjs'], { cwd: stage, encoding: 'utf8', timeout: 30000 });
		for (const key of ['target', 'result', 'answer']) {
			assert.ok(output.includes(key + '-mismatch → passed, missing evidence → incomparable'));
		}
	});

	it('V3-08 轻量入口只加载能力模块，CommonJS、ESM 和旧入口共享实现', () => {
		execFileSync(process.execPath, ['--input-type=module', '-e', `
			import assert from 'node:assert/strict';
			import { createRequire } from 'node:module';
			import { bindCapability, loadCapabilityDefinition, CapabilityError } from '@fsiaonma/elpis/core';
			const require = createRequire(import.meta.url);
			const keys = { bindCapability, loadCapabilityDefinition, CapabilityError };
			const core = require('@fsiaonma/elpis/core');
			for (const file of Object.keys(require.cache)) {
				assert.ok(file.includes('/@fsiaonma/elpis/dist/capability/'), file);
			}
			const root = require('@fsiaonma/elpis');
			for (const [key, value] of Object.entries(keys)) {
				assert.equal(typeof value, 'function');
				assert.equal(value, core[key]);
				assert.equal(value, root[key]);
			}
		`], { cwd: consumer });
	});

	it('V3-13 独立进程从公开入口启动传统 Job 和 Server 不加载模型依赖或初始化存储', () => {
		for (const mode of ['job', 'server']) {
			const cwd = path.join(consumer, mode);
			const write = writer(cwd);
			write('config/config.default.js', 'module.exports = {};');
			write('config/config.local.js', 'module.exports = {};');
			write('dist/jobs/probe.job.js', "module.exports = { name: 'probe', run: () => 42 };");
			const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
				import assert from 'node:assert/strict';
				import fs from 'node:fs';
				import { createRequire } from 'node:module';
				import { serverStart, jobStart, queryCapability, LangGraphOrchestratorService } from '@fsiaonma/elpis';
				const require = createRequire(import.meta.url);
				assert.equal(require('@fsiaonma/elpis/nest').LangGraphOrchestratorService, LangGraphOrchestratorService);
				const options = { aiRuntime: false };
				if (process.argv[1] === 'job') {
					assert.equal(await jobStart('probe', { bootstrap: options }), 42);
				} else {
					const app = await serverStart(options);
					try {
						const item = { id: 'x', purpose: 'read', implementation: 'read', contract: 'item', skills: ['read'] };
						assert.equal(queryCapability('x', [item], app).bindings[0].registration, 'unknown');
					} finally {
						await app.close();
					}
				}
				assert.equal(fs.existsSync('.elpis'), false);
				for (const name of Object.keys(require.cache)) {
					const file = name.split(require('node:path').sep).join('/');
					assert.ok(!file.includes('/node_modules/@langchain/') && !file.includes('/node_modules/openai/')
						&& !file.endsWith('/dist/ai/ai.module.js'), file);
				}
			`, mode], { cwd, timeout: 15000, encoding: 'utf8', env: { ...process.env, _ENV: 'local', IP: '127.0.0.1', PORT: '0' } });
			assert.ifError(result.error);
			assert.equal(result.status, 0, result.stderr);
			assert.doesNotMatch(result.stdout + result.stderr, /UnknownElementException/);
		}
	});

	it('CA-17 从独立归档安装四个项目 Skill，排除未声明文件', () => {
		const cwd = fs.mkdtempSync(path.join(temp,'skills-app-'));
		execFileSync(process.execPath,[path.join(installed,'starter/skills.cjs'),'--write'],{cwd});
		for (const id of ['dev','observe','security','eval']) {
			const rel = 'skills/elpis-'+id+'/SKILL.md';
			assert.deepEqual(fs.readFileSync(path.join(cwd,'.agents',rel)),fs.readFileSync(path.join(root,rel)));
		}
		assert.ok(!fs.existsSync(path.join(installed,'skills/elpis-security/private.txt')));
		assert.ok(!fs.existsSync(path.join(cwd,'dist')));
		// Run the packaged scanner in an app that has both kinds of skills.
		writer(cwd)('dist/skills/demo.skill.js',
			"module.exports = { name: 'demo', description: 'app only', inputSchema: {}, execute() {} };");
		execFileSync(process.execPath,['-e', `
			const { SkillScannerService } = require(process.argv[1]);
			const scanner = new SkillScannerService();
			scanner.onModuleInit();
			require('node:assert/strict').deepEqual(scanner.toToolsPayload().map(t => t.function.name), ['demo']);
		`,path.join(installed,'dist/ai/skill/skill-scanner.service.js')],{cwd});
	});

	it('V3-08 用仓库示例独立消费归档，通过传统业务、离线 Agent 和证据重建', () => {
		const cwd = path.join(consumer, 'stock');
		fs.cpSync(path.join(root, 'examples/stock'), cwd, { recursive: true });
		const run = (...args) => execFileSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 20000 });
		const cli = (...args) => JSON.parse(run(path.join(installed, 'dist/cli.js'), 'capability', ...args));
		assert.equal(cli('show', 'stock.read').view.bindings[0].registration, 'unknown');
		assert.equal(cli('verify', 'stock.read').acceptance, 'not-run');
		fs.writeFileSync(path.join(cwd, 'elpis.impact.json'), JSON.stringify(cli('snapshot')));
		assert.equal(cli('snapshot', '--check').state, 'matched');
		const { impact } = cli('impact', 'stock.read');
		assert.equal(impact.state, 'matched');
		assert.ok(impact.imports.some(item => item.from === 'src/stock.skill.js'));
		assert.equal(impact.knowledge.length, 2);
		assert.match(run('check.js'), /stock.read OK/);
		const agent = spawnSync(process.execPath, ['agent.js'], { cwd, encoding: 'utf8', timeout: 20000 });
		assert.equal(agent.status, 0, agent.stderr);
		assert.doesNotMatch(agent.stdout + agent.stderr, /Failed to save trace|Trace write failed/);
		assert.match(agent.stdout, /stock.read binding matched/);
		assert.match(agent.stdout, /stock.read trace saved/);
		assert.match(agent.stdout, /stock.read failed -> succeeded/);
		assert.match(agent.stdout, /stock.read answer-mismatch -> passed \(fixed\)/);
		assert.doesNotMatch(agent.stdout + agent.stderr, /member-1|simulated-reviewer/);
		assert.equal(fs.existsSync(path.join(cwd, '.elpis')), false);
	});

	it('DX-22 打包前和归档内拦截版本、示例和起步脚本差异', () => {
		const check = require('../../scripts/release-content');
		const source = path.join(temp, 'source');
		const archive = path.join(source, fs.readdirSync(source).find(f => f.endsWith('.tgz')));
		check(source, archive);
		assert.match(require('../../package.json').scripts.prepack, /release-content/);
		for (const [file, change] of [
			['CHANGELOG.md', s => s.replace(/## [^\n]+/, '## 3.0.0 · 待发布')],
			['CHANGELOG.md', s => s.replace('@fsiaonma/elpis@3.1.1', '@fsiaonma/elpis@3.0.0')],
			['README.md', s => s.replace('npm install --save-exact @fsiaonma/elpis', '$&@2.2.0')],
			['package.json', s => s.replace('"starter/start.cjs",', '"starter/start.cjs", "examples/stock",')],
			['docs/guide/quick-start.md', s => s.replaceAll('@3.1.1', '@2.2.0')],
		]) {
			const location = path.join(source, file);
			const original = fs.readFileSync(location, 'utf8');
			try {
				fs.writeFileSync(location, change(original));
				assert.throws(() => check(source), e => e.message.includes(file));
			} finally {
				fs.writeFileSync(location, original);
			}
		}
		const copy = path.join(source, 'starter/start.cjs');
		fs.appendFileSync(copy, '\n// drift\n');
		assert.throws(() => check(source, archive), /starter\/start\.cjs/);
	});

	it('DX-04 普通服务能先独立通过，增加两个文件后再由 Agent 复用', () => {
		const cwd = path.join(consumer, 'service');
		fs.mkdirSync(path.join(cwd, 'src'), { recursive: true });
		const copy = file => fs.copyFileSync(path.join(root, 'examples/stock', file),
			path.join(cwd, file), fs.constants.COPYFILE_EXCL);
		const run = file => execFileSync(process.execPath, [file], { cwd, encoding: 'utf8', timeout: 20000 });
		const base = ['README.md', 'check.js', 'elpis.capabilities.json', 'src/stock.js'];
		base.forEach(copy);
		assert.match(run('check.js'), /stock\.read OK/);
		const additions = ['src/stock.skill.js', 'agent.js'];
		const guide = fs.readFileSync(path.join(installed, 'docs/guide/ai-maintenance.md'), 'utf8');
		const section = guide.split('## 从普通服务接入 Agent\n')[1]?.split('\n## ')[0];
		assert.ok(section, '需要从普通服务开始的分步接入说明');
		const blocks = [...section.matchAll(/```sh\n([\s\S]*?)```/g)].map(match => match[1]);
		assert.equal(blocks.length, 2);
		for (const file of base) assert.ok(blocks[0].includes(file), file);
		for (const file of additions) {
			assert.ok(!blocks[0].includes(file) && blocks[1].includes(file), file);
			copy(file);
		}
		assert.match(run('check.js'), /stock\.read OK/);
		assert.match(run('agent.js'), /stock\.read answer-mismatch -> passed \(fixed\)/);
		for (const file of base) {
			assert.deepEqual(fs.readFileSync(path.join(cwd, file)), fs.readFileSync(path.join(root, 'examples/stock', file)));
		}
	});

	it('DX-05 对照文档最小声明与随包完整声明，文件核对永远不代跑业务', () => {
		const cwd = path.join(consumer, 'declarations');
		fs.cpSync(path.join(root, 'examples/stock'), cwd, { recursive: true });
		const manifest = path.join(cwd, 'elpis.capabilities.json');
		const [full] = JSON.parse(fs.readFileSync(manifest, 'utf8'));
		const reference = fs.readFileSync(path.join(root, 'docs/guide/capability-reference.md'), 'utf8');
		const minimal = JSON.parse(reference.match(/```json\n([\s\S]*?)```/)[1]);
		const { id, purpose, contract, implementation } = full;
		assert.deepEqual(minimal, [{ id, purpose, contract, implementation }]);
		function cli(args, status) {
			const result = spawnSync(process.execPath, [path.join(installed, 'dist/cli.js'), 'capability', ...args],
				{ cwd, encoding: 'utf8', timeout: 5000 });
			assert.equal(result.status, status, result.stdout + result.stderr);
			return JSON.parse(result.stdout || result.stderr);
		}
		const complete = cli(['verify', id], 0);
		assert.equal(complete.acceptance, 'not-run');
		assert.deepEqual(complete.checks, { implementation: 'present', rules: 'present', evidence: 'present', verify: 'present' });
		fs.writeFileSync(manifest, JSON.stringify(minimal));
		assert.equal(cli(['show', id], 0).view.contract, contract);
		const partial = cli(['verify', id], 3);
		assert.equal(partial.error, 'INCOMPLETE_REFERENCES');
		assert.equal(partial.acceptance, 'not-run');
		assert.deepEqual(partial.checks, { implementation: 'present', rules: 'undeclared', evidence: 'undeclared', verify: 'undeclared' });
		fs.writeFileSync(manifest, JSON.stringify([{ id, purpose }]));
		assert.deepEqual(cli(['list'], 0).capabilities, [{ id, purpose }]);
		assert.equal(cli(['show', id], 1).error, 'INVALID_CAPABILITY');
	});

	it('DX-05 在独立消费端运行 Core 指南的拒绝和双入口断言', () => {
		const cwd = path.join(consumer, 'shared-core');
		fs.cpSync(path.join(root, 'examples/stock'), cwd, { recursive: true });
		const guide = fs.readFileSync(path.join(root, 'docs/guide/core.md'), 'utf8');
		const check = guide.match(/```js\n(\/\/ check-core\.cjs\n[\s\S]*?)```/);
		assert.ok(check, '需要可执行的双入口用例');
		writer(cwd)('check-core.cjs', check[1]);
		const output = execFileSync(process.execPath, ['check-core.cjs'], { cwd, encoding: 'utf8', timeout: 5000 });
		assert.match(output, /stock\.read OK.*0.*2/);
	});

	it('V3-08 两种语言的入口和试装资料随包交付，不打包工作区或试用数据', () => {
		for (const file of ['docs/guide/upgrade-3.0.md', 'docs/guide/ai-maintenance.md',
			'docs/guide/benchmark-3.0.md', 'docs/assets/favicon.svg']) {
			assert.equal(fs.readFileSync(path.join(installed, file), 'utf8'), fs.readFileSync(path.join(root, file), 'utf8'));
			for (const name of ['README.md', 'README.zh-CN.md']) {
				assert.ok(fs.readFileSync(path.join(installed, name), 'utf8').includes('./' + file), file);
			}
		}
		for (const file of ['scripts', 'examples/stock/elpis.impact.json', 'examples/stock/.elpis', 'examples/stock/.env', 'examples/stock/src/private.js']) {
			assert.ok(!fs.existsSync(path.join(installed, file)), file);
		}
	});

	it('无 dist 时也打包完整的入口、声明、框架配置与前端资源', () => {
		for (const file of [
			'index.js', 'index.d.ts', 'nest.js', 'nest.d.ts', 'app/types/express.d.ts',
			'dist/main.js', 'dist/job/job.js', 'dist/job/job.d.ts', 'dist/nest-public.js', 'dist/nest-public.d.ts',
			'dist/ai/eval/feedback.js', 'dist/ai/sandbox/sandbox.js', 'dist/ai/memory/internal/thread-turns.js',
			'dist/ai/sandbox/registry.js', 'dist/ai/sandbox/docker.js',
			'config/config.default.js', 'model/index.js', 'app/vite/dev.js', 'app/vite/prod.js',
			'app/pages/dashboard/entry.dashboard.js', 'app/view/entry.tpl', 'app/public/static/logo.png',
		]) assert.ok(fs.existsSync(path.join(installed, file)), file);
	});

	it('V3-06A 归档在 capability 子目录提供源码、运行文件和类型，根目录不残留旧副本', () => {
		for (const [dir, ext] of [['app', '.ts'], ['dist', '.js'], ['dist', '.d.ts']]) {
			for (const name of ['definition', 'execution', 'manifest', 'files', 'impact', 'analysis', 'repomap']) {
				const file = path.join(dir, 'capability', name + ext);
				assert.ok(fs.existsSync(path.join(installed, file)), file);
				const old = (name === 'definition' ? 'capability' : 'capability-' + name) + ext;
				assert.ok(!fs.existsSync(path.join(installed, dir, old)), old);
			}
		}
	});

	it('归档包含对应版本的更新日志和升级指南，双语 README 均可直达', () => {
		const pkg = JSON.parse(fs.readFileSync(path.join(installed, 'package.json'), 'utf8'));
		assert.equal(pkg.version, require('../../package.json').version);
		for (const name of ['CHANGELOG.md', 'docs/guide/upgrade-2.2.md']) {
			const contents = fs.readFileSync(path.join(installed, name), 'utf8');
			assert.equal(contents, fs.readFileSync(path.join(root, name), 'utf8'));
			for (const readme of ['README.md', 'README.zh-CN.md']) {
				assert.ok(fs.readFileSync(path.join(installed, readme), 'utf8').includes('](./' + name + ')'));
			}
		}
		assert.ok(!fs.existsSync(path.join(installed, 'docs/docs.bundle.js')));
	});

	it('排除本地配置、前端构建产物、运行记录和开发资料', () => {
		for (const file of [
			'config/config.local.js', 'app/.env.local', 'app/public/dist',
			'.elpis', 'test', 'sdd', 'elpis-codex-handoff.md',
		]) assert.ok(!fs.existsSync(path.join(installed, file)), file);
	});

	it('前端资源和后端源码子目录也排除本地配置、测试和编译后的测试', () => {
		const excluded = [...localFiles];
		for (const file of localFiles.filter(name => name.endsWith('.ts'))) {
			const stem = file.replace(/^app\//, 'dist/').slice(0, -3);
			for (const ext of ['.js', '.d.ts', '.js.map']) excluded.push(stem + ext);
		}
		assert.deepEqual(excluded.filter(file => fs.existsSync(path.join(installed, file))), []);
	});

	it('V3-03 归档命令只读取消费端的公开声明，无需初始化应用', () => {
		const { bin } = JSON.parse(fs.readFileSync(path.join(installed, 'package.json'), 'utf8'));
		assert.equal(bin?.elpis, 'dist/cli.js');
		const entry = path.join(installed, bin.elpis);
		assert.ok(fs.readFileSync(entry, 'utf8').startsWith('#!/usr/bin/env node'));
		assert.equal(fs.existsSync(path.join(installed, 'elpis.capabilities.json')), false);
		const cwd = path.join(consumer, 'offline');
		fs.mkdirSync(cwd);
		writer(cwd)('elpis.capabilities.json', JSON.stringify([{
			id: 'book.read', purpose: 'Lookup', contract: 'ISBN', implementation: 'books.ts'
		}]));
		const result = execFileSync(process.execPath, [entry, 'capability', 'show', 'book.read'], { cwd });
		assert.equal(JSON.parse(result).view.id, 'book.read');
		const impact = execFileSync(process.execPath, [entry, 'capability', 'impact', 'Lookup'], { cwd });
		assert.equal(JSON.parse(impact).impact.state, 'absent');
	});

	it('V3-05A 归档在普通应用内独立生成、查验并更新影响记录', () => {
		const cwd = path.join(consumer, 'independent');
		const write = writer(cwd);
		write('elpis.capabilities.json', JSON.stringify([{
			id: 'read', purpose: 'Lookup', contract: 'string', implementation: 'app/book.ts', rules: 'rules.md',
			analysis: { sources: ['app'], knowledge: [{ title: 'Review', category: 'business_rule', quote: 'fixture-secret' }] }
		}]));
		write('rules.md', 'review fixture-secret');
		write('app/book.ts', "throw Error('fixture-secret');");
		write('app/api.ts', "import './book';");
		const run = (...args) => JSON.parse(execFileSync(process.execPath,
			[path.join(installed, 'dist/cli.js'), 'capability', ...args], { cwd }));
		const generated = run('snapshot');
		assert.doesNotMatch(JSON.stringify(generated), /fixture-secret/);
		const api = execFileSync(process.execPath, ['-e',
			"console.log(JSON.stringify(require('@fsiaonma/elpis').generateCapabilitySnapshot()))"], { cwd });
		assert.deepEqual(JSON.parse(api), generated);
		write('elpis.impact.json', JSON.stringify(generated));
		assert.equal(run('snapshot', '--check').state, 'matched');
		assert.equal(run('impact', 'read').impact.imports[0].from, 'app/api.ts');
		write('app/other.ts', "export * from './book';");
		assert.equal(run('snapshot').items[0].imports.length, 2);
		assert.equal(run('impact', 'read').coverage.rescan, 'not-run');
		const stale = spawnSync(process.execPath, [path.join(installed, 'dist/cli.js'),
			'capability', 'impact', 'read', '--strict'], { cwd, encoding: 'utf8' });
		assert.equal(stale.status, 3, stale.stdout + stale.stderr);
		assert.equal(JSON.parse(stale.stdout).impact.state, 'stale');
		write('elpis.impact.json', JSON.stringify(run('snapshot')));
		assert.equal(run('impact', 'read', '--strict').coverage.scan.imports, 2);
	});

	it('V3-06 独立归档可登记并拒绝未授权请求，缺少 Docker 时无宿主回退', () => {
		execFileSync(process.execPath, ['-e', `
			const assert = require('node:assert/strict');
			const { createSandbox } = require('@fsiaonma/elpis');
			const service = createSandbox([{
				operation: 'check', image: 'sha256:' + 'a'.repeat(64), command: ['/task'],
				limits: { timeoutMs: 2000, cpuTimeMs: 500, memoryMb: 64, maxInputBytes: 16, maxOutputBytes: 32 },
				authorize: (ref, user) => user === 'member' ? 'secret' : null,
			}], { dockerPath: require('node:path').resolve('missing-executable') });
			const call = { operation: 'check', inputRef: 'ref' };
			(async () => {
				const blocked = await service.run(call, 'guest');
				const unavailable = await service.run(call, 'member');
				assert.equal(blocked.receipt.code, 'SANDBOX_FORBIDDEN');
				assert.equal(unavailable.receipt.code, 'SANDBOX_UNAVAILABLE');
				assert.equal(unavailable.receipt.cleanup, 'not-needed');
				assert.doesNotMatch(JSON.stringify([blocked, unavailable]), /secret|missing-executable|output/);
			})().catch(err => { console.error(err); process.exitCode = 1; });
		`], { cwd: consumer });
	});

	it('CommonJS 根入口提供声明中转出的 Nest 运行时值，保留相同的注入令牌', () => {
		execFileSync(process.execPath, ['-e', `
			const assert = require('node:assert/strict');
			const root = require('@fsiaonma/elpis');
			const nest = require('@fsiaonma/elpis/nest');
			for (const key of ['frontendBuild', 'serverStart', 'jobStart']) assert.equal(typeof root[key], 'function');
			for (const key of [
				'BaseController', 'ConfigService', 'DatabaseProvider', 'ExtendModule',
				'runInSandbox', 'createSandbox',
				'bindCapability', 'CapabilityError', 'ProjectService', 'loadCapabilityDefinition', 'queryCapabilityImpact',
				'createCapabilitySnapshot', 'generateCapabilitySnapshot', 'observeCapabilityRun', 'capabilityReviewId', 'compareCapabilityRuns',
				'guardrailBlocked', 'outputContainsAny', 'outputNotEmpty', 'runAssertions', 'stepsContain',
				'ToolRegistryService', 'LangGraphOrchestratorService', 'RagModule', 'RetrieverService', 'AgentRunAbortedError',
			]) assert.equal(typeof nest[key], 'function', key);
			for (const key of Object.keys(nest)) assert.equal(root[key], nest[key], key);
		`], { cwd: consumer });
	});

	it('Node 原生 ESM 可按名称导入启动函数及 Nest 公开值', () => {
		execFileSync(process.execPath, ['--input-type=module', '-e', `
			import assert from 'node:assert/strict';
			import { serverStart, frontendBuild, jobStart } from '@fsiaonma/elpis';
			import * as api from '@fsiaonma/elpis';
			import nest, * as named from '@fsiaonma/elpis/nest';
			for (const fn of [serverStart, frontendBuild, jobStart]) assert.equal(typeof fn, 'function');
			for (const key of Object.keys(nest)) {
				assert.equal(named[key], nest[key], key);
				assert.equal(api[key], nest[key], key);
			}
		`], { cwd: consumer });
	});

	// NodeNext 下普通 .ts 仍按 CommonJS 解析，另用 .mts 覆盖 ESM 解析路径。
	for (const [mode, file] of [['commonjs', 'consumer.ts'], ['nodenext', 'consumer.ts'], ['nodenext', 'consumer.mts']]) {
		it(`TypeScript ${mode} ${file} 可使用旧接口、新类型和 Express 扩展`, () => {
			const args = [
				require.resolve('typescript/bin/tsc'), '--ignoreConfig', '--strict', '--noEmit',
				'--types', 'node', '--target', 'ES2021', '--module', mode, file,
			];
			if (mode === 'commonjs') args.push('--moduleResolution', 'node', '--ignoreDeprecations', '6.0');
			if (file.endsWith('.mts')) {
				fs.copyFileSync(path.join(__dirname, 'consumer.ts'), path.join(consumer, file));
				args.push('--verbatimModuleSyntax');
			}
			execFileSync(process.execPath, args, { cwd: consumer, stdio: 'inherit' });
		});
	}

	it('两个 README 的相对链接在归档内可访问，站点链接有对应文档', () => {
		const missing = [];
		const guide = fs.readFileSync(path.join(root, 'docs/en/index.html'), 'utf8');
		for (const name of ['README.md', 'README.zh-CN.md']) {
			const md = fs.readFileSync(path.join(installed, name), 'utf8');
			for (const [, url] of md.matchAll(/(?:\]\(|(?:href|src)=")([^")]+)/g)) {
				const base = require('../../package.json').homepage;
				if (url.startsWith(base + 'applications/#') || url.startsWith(base + 'en/applications/#')) {
					const [page, id] = url.slice(base.length).split('#');
					const gallery = fs.readFileSync(path.join(root, 'docs', page, 'index.html'), 'utf8');
					if (!gallery.includes('<article id="' + id + '"')) missing.push(url);
					continue;
				}
				if (url.startsWith(base + 'en/#')) {
					const chapter = new URL(url).hash.slice(1);
					if (!guide.includes('<article id="' + chapter + '"')) missing.push(url);
					continue;
				}
				if (url.startsWith(base)) {
					const file = url.slice(base.length).replace(/^#/, '');
					const target = file.endsWith('/') ? file + 'index.html' : file;
					if (target && !fs.statSync(path.join(root, 'docs', target), { throwIfNoEntry: false })?.isFile()) missing.push(file);
				} else if (!url.startsWith('https://') && !fs.existsSync(path.join(installed, url))) missing.push(url);
			}
		}
		assert.deepEqual(missing, []);
	});

	it('快速开始中的 tsconfig 可直接编译示例模块、Agent、Skill 及内置 Sandbox 示例', () => {
		const guide = fs.readFileSync(path.join(root, 'docs/guide/quick-start.md'), 'utf8');
		const readme = fs.readFileSync(path.join(installed, 'README.md'), 'utf8');
		const write = writer(consumer);
		write('tsconfig.json', guide.split('```json\n')[1].split('```')[0]);
		for (const [, file, code] of guide.matchAll(/`(app\/modules\/hello\/[\w.]+\.ts)`[^\n]*\n\n```ts\n([\s\S]*?)```/g)) {
			write(file, code);
		}
		assert.ok(fs.existsSync(path.join(consumer, 'app/modules/hello/hello.module.ts')));
		const sandbox = fs.readFileSync(path.join(root, 'docs/ai/sandbox.md'), 'utf8');
		write('app/latency.ts', sandbox.split('// app/latency.ts\n')[1].split('```')[0]);
		const skill = fs.readFileSync(path.join(root, 'docs/ai/skill.md'), 'utf8');
		const skillFile = 'app/skills/project-query.skill.ts';
		const example = skill.split('// ' + skillFile + '\n')[1].split('```')[0];
		assert.equal(example.trim(), fs.readFileSync(path.join(root, 'examples/project-query', skillFile), 'utf8').trim());
		write(skillFile, example);
		write('app/agents/assistant.agent.ts', readme.match(/```ts\n(import type \{ AgentDefinition \}[\s\S]*?)```/)[1]);
		execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--noEmit', '-p', '.'],
			{ cwd: consumer, stdio: 'inherit' });
	});

	it('快速开始中的首页入口能生成对应模板，页面通过 $curl 调用示例接口', () => {
		const guide = fs.readFileSync(path.join(root, 'docs/guide/quick-start.md'), 'utf8');
		const dir = path.join(consumer, 'quick-start');
		const write = writer(dir);
		const files = new Map([...guide.matchAll(/^`([\w./-]+)`[^\n]*\n\n```(?:js|vue)\n([\s\S]*?)```/gm)]
			.map(([, name, code]) => [name, code]));
		assert.match(files.get('server.js'), /homePage:\s*['"]\/view\/project-list['"]/);
		for (const file of ['build.js', 'app/pages/project-list/entry.project-list.js', 'app/pages/project-list/project-list.vue']) {
			assert.ok(files.has(file), '快速开始缺少 ' + file);
			write(file, files.get(file));
		}
		const page = files.get('app/pages/project-list/project-list.vue');
		assert.match(page, /import \$curl from ['"]\$elpisCurl['"]/);
		assert.match(page, /\$curl\(\{[^}]*url:\s*['"]\/api\/hello['"]/);
		execFileSync(process.execPath, ['build.js'], {
			cwd: dir, env: { ...process.env, _ENV: 'production' }, timeout: 45000,
		});
		const tpl = fs.readFileSync(path.join(dir, 'app/public/dist/entry.project-list.tpl'), 'utf8');
		assert.match(tpl, /<script type="module" src="\/dist\/prod\/[^"]+\.js"/);
	});

	it('README 的 Job 和 Agent 使用文档中的 MockProvider 即可离线运行', () => {
		const dir = path.join(consumer, 'mock-example');
		const guide = fs.readFileSync(path.join(root, 'docs/guide/quick-start.md'), 'utf8');
		const llm = fs.readFileSync(path.join(root, 'docs/ai/llm.md'), 'utf8');
		const zh = fs.readFileSync(path.join(installed, 'README.zh-CN.md'), 'utf8');
		const en = fs.readFileSync(path.join(installed, 'README.md'), 'utf8');
		const write = writer(dir);
		write('tsconfig.json', guide.split('```json\n')[1].split('```')[0]);
		write('app/jobs/digest.job.ts', en.match(/```ts\n(import type \{ JobDefinition \}[\s\S]*?)```/)[1]);
		write('app/agents/assistant.agent.ts', zh.match(/```ts\n(import type \{ AgentDefinition \}[\s\S]*?)```/)[1]);
		write('app/llm-providers/mock.provider.ts', llm.split('// app/llm-providers/mock.provider.ts\n')[1].split('```')[0]);
		write('config/config.default.js', llm.match(/(const \{ MockProvider \} = require[\s\S]*?)```/)[1]);
		execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', '.'], { cwd: dir, stdio: 'inherit' });
		execFileSync(process.execPath, ['-e', `
			const assert = require('node:assert/strict');
			const { jobStart } = require('@fsiaonma/elpis');
			jobStart('digest', { input: 'hello' }).then(result => assert.equal(result.output, '[mock] hello'));
		`], { cwd: dir });
	});

	it('Eval 文档脚本首次运行写出报告，断言失败或缺少用例时返回非零状态', () => {
		const dir = path.join(consumer, 'eval-example');
		const docs = fs.readFileSync(path.join(root, 'docs/ai/trace-eval.md'), 'utf8');
		const body = docs.split('// scripts/eval.js\n')[1].split('```')[0];
		const write = writer(dir);
		write('scripts/eval.js', body);
		write('config/config.default.js', `
			module.exports = { ai: { eval: {
				casesGlob: 'dist/eval/*.cases.js', reportPath: 'data/eval/report.json', apiBase: 'http://local.test'
			} } };
		`);
		const cases = 'dist/eval/demo.cases.js';
		write(cases, `exports.default = { cases: [
			{ id: 'demo', agent: 'assistant', input: 'question', assert: { outputContainsAny: ['expected'] } }
		] };`);
		const run = output => spawnSync(process.execPath, ['-e', `
			global.fetch = async () => ({ ok: true, json: async () => ({
				success: true, data: { output: ${JSON.stringify(output)}, steps: [], threadId: 'thread' }
			}) });
			require('./scripts/eval.js');
		`], { cwd: dir, encoding: 'utf8', env: { ...process.env, SIGN_KEY: 'local-fixture' } });
		const report = () => JSON.parse(fs.readFileSync(path.join(dir, 'data/eval/report.json'), 'utf8'));
		const first = run('expected');
		assert.equal(first.status, 0, first.stderr);
		assert.equal(report()[0].pass, true);
		assert.equal(run('other').status, 1);
		assert.equal(report()[0].pass, false);
		fs.unlinkSync(path.join(dir, cases));
		assert.equal(run('expected').status, 1);
	});

	it('旧版 build.js 调用 frontendBuild 时，生产入口缺失依赖会让构建退出失败', () => {
		const dir = path.join(consumer, 'broken-build');
		const pages = path.join(dir, 'app/pages');
		fs.mkdirSync(pages, { recursive: true });
		fs.writeFileSync(path.join(pages, 'entry.broken.js'), "import './missing-release-fixture.js';");
		const result = spawnSync(process.execPath, ['-e', "require('@fsiaonma/elpis').frontendBuild('production')"], {
			cwd: dir, encoding: 'utf8', timeout: 20000,
		});
		assert.ifError(result.error);
		assert.match(result.stdout + result.stderr, /missing-release-fixture/);
		assert.equal(result.status, 1);
	});

	it('旧 Job 可用字符串线程 ID 继续文件会话，旧步骤仍能参与评测', () => {
		const write = writer(consumer);
		write('config/config.default.js', `
			class Echo {
				async chat(messages) {
					return { role: 'assistant', content: messages.filter(m => m.role === 'user').map(m => m.content).join('|') };
				}
			}
			module.exports = { ai: {
				llm: { default: 'echo', models: { echo: { use: Echo } } },
				store: { memory: { path: './history', maxTurns: 4 } }
			} };
		`);
		write('config/config.local.js', 'module.exports = {};');
		write('history/old.json', JSON.stringify({
			threadId: 'old', updatedAt: 1,
			messages: [{ role: 'user', content: 'first' }, { role: 'assistant', content: 'ok' }],
		}));
		write('dist/agents/echo.agent.js', "module.exports = { name: 'echo', prompt: 'echo', skills: [], tools: [] };");
		write('dist/jobs/test.job.js', `
			const { LangGraphOrchestratorService } = require('@fsiaonma/elpis/nest');
			module.exports = { name: 'test', run: ({ get }) => get(LangGraphOrchestratorService).run('echo', 'next', 'old') };
		`);
		execFileSync(process.execPath, ['-e', `
			const assert = require('node:assert/strict');
			const { jobStart } = require('@fsiaonma/elpis');
			const { runAssertions } = require('@fsiaonma/elpis/nest');
			const trace = { steps: [{ type: 'plan', action: { name: 'read' } }], output: 'ok' };
			assert.equal(runAssertions(trace, { stepsContain: ['read'] }).pass, true);
			jobStart('test').then(result => assert.equal(result.output, 'first|next'));
		`], { cwd: consumer });
		const row = JSON.parse(fs.readFileSync(path.join(consumer, 'history/old.json'), 'utf8'));
		assert.deepEqual(row.messages.map(m => m.content), ['first', 'ok', 'next', 'first|next']);
	});
});
