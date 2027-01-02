const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const pkg = require('../../package.json');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

describe('Part 9 · 编程助手', () => {
	it('CA-02 随包提供有来源的开发入口和离线指南', () => {
		for (const file of ['DEVELOPMENT.md', ...['quick-start', 'crud', 'assistant', 'first-agent', 'capability-reference'].map(n => 'docs/guide/' + n + '.md')]) {
			assert.ok(pkg.files.includes(file), file);
			assert.ok(read(file).length);
		}
		const entry = read('DEVELOPMENT.md');
		for (const marker of [pkg.name, pkg.repository.url.slice(4, -4), 'package-lock.json', 'MANIFEST_NOT_FOUND', 'aiRuntime']) {
			assert.ok(entry.includes(marker), marker);
		}
	});
	it('CA-03 独立开发 Skill 无运行时注册，带明确触发条件', () => {
		const file = 'skills/elpis-dev/SKILL.md';
		assert.ok(pkg.files.includes(file));
		const skill = read(file);
		assert.match(skill, /^---\nname: elpis-dev\ndescription: .*Elpis.*\n---/);
		for (const term of ['@fsiaonma/elpis', 'DEVELOPMENT.md', 'AGENTS.md', '--strict', 'ai.access']) assert.ok(skill.includes(term), term);
	});
	describe('CA-04 至 CA-06 · 从安装目录创建独立应用', () => {
		let cwd;
		beforeEach(() => { cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-starter-')); });
		afterEach(() => fs.rmSync(cwd, { recursive: true, force: true }));
		const run = (...args) => spawnSync(process.execPath, [path.join(root, 'starter/start.cjs'), ...args], { cwd, encoding: 'utf8' });
		it('预览不写入，拒绝覆盖、路径穿越和链接', () => {
			for (const name of ['../child', 'a/b', '.', '-a', 'A']) assert.notEqual(run('web', name, '--write').status, 0);
			assert.equal(run('web', 'demo').status, 0);
			assert.deepEqual(fs.readdirSync(cwd), []);
			fs.writeFileSync(path.join(cwd, 'AGENTS.md'), 'keep');
			fs.symlinkSync('.', path.join(cwd, 'demo'));
			assert.notEqual(run('web', 'demo', '--write').status, 0);
			assert.deepEqual(fs.readdirSync(cwd).sort(), ['AGENTS.md', 'demo']);
			assert.equal(fs.readFileSync(path.join(cwd, 'AGENTS.md'), 'utf8'), 'keep');
		});
		for (const [mode, id] of [['web', 'hello.read'], ['agent', 'stock.read']]) {
			it(mode + ' 仓库示例生成可接手的应用，拒绝重复，核对规则和验证入口', function() {
				this.timeout(8000);
				const made = spawnSync(process.execPath, [path.join(root, 'examples/starter/start.cjs'),
					mode, 'demo', '--write'], { cwd, encoding: 'utf8' });
				assert.equal(made.status, 0, made.stderr);
				const dir = path.join(cwd, 'demo');
				const file = name => fs.readFileSync(path.join(dir, name), 'utf8');
				const instruction = file('AGENTS.md');
				assert.match(instruction, /--strict/);
				assert.ok(instruction.includes(id));
				const meta = JSON.parse(file('package.json'));
				assert.equal(meta.dependencies[pkg.name], pkg.version);
				assert.ok(meta.scripts['verify:' + id]);
				const [def] = JSON.parse(file('elpis.capabilities.json'));
				assert.equal(def.id, id);
				assert.ok(file(def.rules.split('#')[0]) && file(def.verify));
				assert.equal(fs.existsSync(path.join(dir, 'node_modules')), false);
				assert.notEqual(run(mode, 'demo', '--write').status, 0);
				assert.equal(file('AGENTS.md'), instruction);
				const cli = (...args) => spawnSync(process.execPath, [path.join(root, 'dist/cli.js'), 'capability', ...args], { cwd: dir, encoding: 'utf8' });
				const check = cli('verify', id);
				assert.equal(check.status, 0, check.stdout);
				assert.equal(JSON.parse(check.stdout).acceptance, 'not-run');
				const snapshot = cli('snapshot');
				assert.equal(snapshot.status, 0, snapshot.stdout);
				fs.writeFileSync(path.join(dir, 'elpis.impact.json'), snapshot.stdout);
				assert.equal(cli('impact', id, '--strict').status, 0);
				const target = path.parse(def.implementation.split('#')[0]).name;
				fs.writeFileSync(path.join(dir, def.analysis.sources[0], 'report.js'), `require('./${target}')`);
				assert.equal(JSON.parse(cli('impact', id, '--strict').stdout).impact.state, 'stale');
				// Rebuilding a snapshot does not cover an entry outside the declared scope.
				def.entries = [...(def.entries || []), 'check.js'];
				fs.writeFileSync(path.join(dir, 'elpis.capabilities.json'), JSON.stringify([def]));
				fs.writeFileSync(path.join(dir, 'elpis.impact.json'), cli('snapshot').stdout);
				const incomplete = JSON.parse(cli('impact', id, '--strict').stdout);
				assert.equal(incomplete.coverage.scan.uncoveredEntries, 1);
				assert.equal(incomplete.impact.state, 'unavailable');
			});
		}
	});
});

it('CA-12 双语首页的开发任务集中在首屏下方，与 README 和指南一致', () => {
	for (const en of [false, true]) {
		const home = read(en ? 'docs/en/home/index.html' : 'docs/index.html');
		const readme = read(en ? 'README.md' : 'README.zh-CN.md');
		const guide = read(en ? 'docs/en/guide.html.in' : 'docs/guide/collaboration.md');
		const hero = home.match(/<section class="cosmos">([\s\S]*?)<\/section>/)[1];
		assert.doesNotMatch(hero, /data-task=|class="explain"|class="staff-check"/);
		const scenarios = home.match(/<section class="wrap coding-prompt">([\s\S]*?)<\/section>/)[1];
		const prompts = [...scenarios.matchAll(/data-task="([^"]+)"[^>]*>\s*<code>([^<]+)<\/code>/g)];
		assert.deepEqual(prompts.map(m => m[1]), ['staff', 'resume', 'recommend', 'interview']);
		assert.ok(readme.indexOf(prompts[0][2]) < readme.indexOf('wayplay.webp'));
		for (const [, task, prompt] of prompts) {
			assert.ok(readme.includes(prompt) && guide.includes(prompt), task);
		}
		assert.match(prompts[0][2], en ? /^Use Elpis \(@fsiaonma\/elpis\) to build an employee directory/ : /^请使用 Elpis（@fsiaonma\/elpis）帮我开发一个员工管理系统/);
		assert.match(prompts[1][2], en ? /synthetic.*local.*cloud/i : /合成.*本地.*云端/);
		for (const text of [home, readme, guide]) {
			for (const term of ['@fsiaonma/elpis', 'runId', 'Trace']) assert.ok(text.includes(term), term);
		}
		assert.ok(home.includes('#guide/assistant.md') && home.includes('#guide/quick-start.md'));
		assert.ok(readme.includes('./DEVELOPMENT.md') && readme.includes('./skills/elpis-dev/SKILL.md'));
	}
});

it('CA-12 首页与 README 展示项目交付流程，指南可逐项试用两种模板', () => {
	for (const en of [false, true]) {
		const home = read(en ? 'docs/en/home/index.html' : 'docs/index.html');
		const intro = read(en ? 'README.md' : 'README.zh-CN.md').split('wayplay.webp')[0];
		const chapter = 'guide/codex-3.1.md';
		const skillsIntro = home.match(/<p class="skills-intro">([\s\S]*?)<\/p>/)?.[1] || '';
		assert.match(skillsIntro, en ? /SDD.*spec.*plan.*tasks/i : /SDD.*规格.*方案.*任务/);
		for (const text of [home, intro]) {
			for (const term of ['#' + chapter, 'elpis-dev', 'AGENTS.md']) {
				assert.ok(text.includes(term), term);
			}
		}
		const guide = en ? read('docs/en/index.html').split('<article id="' + chapter + '"')[1]?.split('</article>')[0] : read('docs/' + chapter);
		for (const term of ['npm install --save-exact @fsiaonma/elpis', 'DEVELOPMENT.md', '$elpis-dev', 'elpis.capabilities.json', 'sdd/README.md', 'capability list', 'Trace']) {
			assert.ok(guide.includes(term), term);
		}
		for (const mode of ['web', 'agent']) {
			const preview = 'node node_modules/' + pkg.name + '/starter/start.cjs ' + mode + ' my-' + mode;
			assert.ok((guide.includes(preview + '\n') || guide.includes(preview + '</code>')) && guide.indexOf(preview) < guide.indexOf(preview + ' --write'), preview);
		}
	}
});

it('协作指南的每个练习分别列出规划、执行和可观察的验收结果', () => {
	const lessons = read('docs/guide/collaboration.md').split(/^### /m).slice(1);
	assert.equal(lessons.length, 3);
	for (const lesson of lessons) {
		assert.equal(lesson.match(/^#### /gm)?.length, 3);
		assert.match(lesson, /#### .*核对[^\n]*\n\n- .+\n- .+\n- /);
	}
});

it('CA-12 复制 README 第一条消息即可要求开发、监控、安全和质量验收，分步指南与之对应', () => {
	for (const en of [false,true]) {
		const intro = read(en ? 'README.md' : 'README.zh-CN.md').split('wayplay.webp')[0];
		const prompt = intro.split('```text\n')[1].split('\n```')[0];
		const english = read('docs/en/guide.html.in');
		const chapter = id => en ? english.split('<article id="guide/' + id + '.md"')[1]?.split('</article>')[0] : read('docs/guide/' + id + '.md');
		const project = chapter('collaboration');
		const setup = chapter('assistant');
		for (const word of en ? ['employee directory','request ID','read-only','regression'] : ['员工管理','请求 ID','只读','回归']) {
			assert.ok(prompt.includes(word),word);
		}
		for (const line of prompt.split('\n').filter(Boolean)) assert.ok(project.includes(line),line);
		for (const word of ['#guide/collaboration.md','#guide/assistant.md','$elpis-dev','runId','Observe','Eval']) {
			assert.ok(intro.includes(word),word);
		}
		for (const word of ['.agents/skills/elpis-dev/SKILL.md','$elpis-dev','AGENTS.md','read-stock','runId','Observe','Eval']) {
			assert.ok(setup?.includes(word),word);
		}
	}
});

it('CA-12 双语 README 从正式安装到两种模板预览，再进入应用只读检查', () => {
	for (const name of ['README.md', 'README.zh-CN.md']) {
		const body = read(name);
		const install = body.indexOf('npm install --save-exact ' + pkg.name + '\n');
		assert.ok(install > 0 && install < body.indexOf('```text'), name);
		const next = body.slice(install).split('<details>')[0];
		for (const mode of ['web', 'agent']) {
			const command = 'node node_modules/' + pkg.name + '/starter/start.cjs ' + mode + ' my-' + mode;
			assert.ok(next.includes(command + '\n'), name + ' ' + command);
			assert.ok(next.indexOf(command) < next.indexOf('--write'));
		}
		for (const term of ['elpis delivery <id> --plan', 'not-run', '#guide/codex-3.1.md']) {
			assert.ok(next.includes(term), name + ' ' + term);
		}
	}
});

it('双语与无脚本指南区分只读计划、检查快照和运行交付用例', () => {
	const chapter = 'guide/codex-3.1.md';
	const commands = [
		'npm install --save-exact ' + pkg.name,
		'./node_modules/.bin/elpis capability list',
		'./node_modules/.bin/elpis delivery "$ID" --plan',
		'./node_modules/.bin/elpis capability snapshot',
		'./node_modules/.bin/elpis capability snapshot --check',
		'./node_modules/.bin/elpis delivery "$ID"',
	];
	for (const file of ['docs/' + chapter, 'docs/en/index.html', 'docs/read/index.html']) {
		const body = read(file);
		const guide = file.endsWith('.md') ? body : body.split('id="' + chapter + '"')[1]?.split('</article>')[0];
		assert.ok(guide, file);
		assert.doesNotMatch(guide, /the preview adds|3\.1\.0 预览版/i);
		let prev = -1;
		for (const cmd of commands) {
			const pos = guide.replaceAll('&quot;', '"').indexOf(cmd, prev + 1);
			assert.ok(pos > prev, file + ' → ' + cmd);
			prev = pos;
		}
		for (const text of ['not-run', 'elpis.impact.json', 'incomplete', 'failed', 'passed', 'runId', 'requestId']) {
			assert.ok(guide.includes(text), file + ' → ' + text);
		}
	}
});
