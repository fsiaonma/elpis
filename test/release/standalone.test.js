const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const pkg = require('../../package.json');
const root = path.resolve(__dirname, '../..');

describe('V3-23 单项目交付', () => {
	it('双语 README 将正式归档核验引向迁移指南，独立项目只留历史说明', () => {
		assert.match(pkg.version, /^3\.\d+\.\d+$/);
		for (const file of ['README.md', 'README.zh-CN.md', 'docs/guide/upgrade-3.0.md']) {
			const text = fs.readFileSync(path.join(root, file), 'utf8');
			if (file.startsWith('README')) assert.ok(text.includes('](./docs/guide/upgrade-3.0.md)'), file);
			else assert.ok(text.includes('fsiaonma-elpis-' + pkg.version + '.tgz'), file);
			assert.doesNotMatch(text, /3\.0\.0-rc\.|3\.0 development branch|3\.0 开发分支/);
			for (const item of ['RepoMap', 'Context', 'Observe', 'Eval', 'Sandbox']) assert.ok(text.includes(item), item);
		}
	});

	it('生产依赖不引入本地路径、相邻 Harness 包或别名', () => {
		const historical = /(?:^|\/)elpis-(?:harness|repomap|context|observe|eval|sandbox)(?:@|$)/;
		const lock = require('../../package-lock.json').packages;
		for (const [name, data] of Object.entries(lock)) {
			if (data.dev) continue;
			if (name) {
				assert.ok(!data.link && !/^(?:file:|link:|[./])/.test(data.resolved || ''), name);
				assert.doesNotMatch(name, historical);
				assert.doesNotMatch(data.name || '', historical);
			}
			for (const deps of [data.dependencies, data.optionalDependencies, data.peerDependencies]) {
				for (const [key, spec] of Object.entries(deps || {})) {
					assert.doesNotMatch(key, historical);
					assert.doesNotMatch(spec.replace(/^npm:/, ''), historical);
				}
			}
		}
	});

	it('开发锁不再使用首轮公告命中的可兼容修订版本', () => {
		const affected = new Set(['cross-spawn@7.0.6', 'brace-expansion@1.1.18', 'brace-expansion@5.0.9', 'fast-uri@3.1.7']);
		const packages = require('../../package-lock.json').packages;
		const hits = Object.entries(packages).filter(([name, item]) =>
			affected.has((item.name || name.split('/').pop()) + '@' + item.version));
		assert.deepEqual(hits.map(([name]) => name), []);
	});

	it('同名同版本的其他字节与缺失的登记均在安装前拒绝', () => {
		const { checkArchive } = require('../../sdd/part5-ai-engineering/release/v3-23/verify.cjs');
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-id-'));
		try {
			const file = path.join(dir, 'local.tgz');
			const manifest = { name: pkg.name, version: pkg.version };
			fs.mkdirSync(path.join(dir, 'package'));
			const pack = () => execFileSync('tar', ['-czf', file, '-C', dir, 'package']);
			fs.writeFileSync(path.join(dir, 'package/package.json'), JSON.stringify(manifest));
			pack();
			const integrity = 'sha512-' + createHash('sha512').update(fs.readFileSync(file)).digest('base64');
			const pin = { ...manifest, integrity };
			assert.equal(checkArchive(file, pin).integrity, integrity);
			for (const bad of [undefined, {}, manifest, { ...pin, version: '2.2.0' }, { ...pin, version: '3.0.0' }, { ...pin, name: 'other' }]) {
				assert.throws(() => checkArchive(file, bad));
			}
			fs.writeFileSync(path.join(dir, 'package/extra.js'), 'throw Error()');
			pack();
			assert.throws(() => checkArchive(file, pin), /integrity/);
		} finally { fs.rmSync(dir, { recursive: true, force: true }); }
	});

	it('正式版本号可处于待发布状态，未知状态与版本错配不能误报已发布', () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-site-'));
		try {
			const site = path.join(dir, 'docs');
			fs.mkdirSync(site);
			for (const file of ['app.js', 'build.mjs', 'index.html', 'styles.css']) {
				fs.copyFileSync(path.join(root, 'docs', file), path.join(site, file));
			}
			fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version: '3.0.0' }));
			const build = heading => {
				fs.writeFileSync(path.join(dir, 'CHANGELOG.md'), '## ' + heading + '\n');
				return spawnSync(process.execPath, [path.join(site, 'build.mjs')], { encoding: 'utf8' });
			};
			const output = () => fs.readFileSync(path.join(site, 'docs.bundle.js'), 'utf8');
			assert.equal(build('3.0.0 · 待发布').status, 0);
			const pending = output();
			assert.match(pending, /ELPIS_PREVIEW = true/);
			for (const heading of ['3.0.0 · 未确认', '2.2.0 · 2026-12-22', '3.0.0 · 2026-02-31']) {
				assert.notEqual(build(heading).status, 0, heading);
				assert.equal(output(), pending);
			}
			assert.equal(build('3.0.0 · 2026-12-29').status, 0);
			assert.match(output(), /ELPIS_PREVIEW = false/);
		} finally { fs.rmSync(dir, { recursive: true, force: true }); }
	});
});

it('DX-18 GitHub 文案核对当前标签和安装方法，同时保留 3.0.0 旧证据', () => {
	const plan = require('../../sdd/part5-ai-engineering/dx/github.json');
	const { sourceTag, publish } = require('../../sdd/part5-ai-engineering/release/v3-23-npm-results.json');
	assert.equal(plan.homepage, pkg.homepage);
	assert.equal(sourceTag.split('/').pop(), 'v3.0.0');
	assert.equal(plan.tag, 'v'+pkg.version);
	assert.ok(plan.description.includes('AI') && plan.description.includes('full-stack'));
	assert.equal(new Set(plan.topics).size, plan.topics.length);
	assert.ok(plan.topics.length && plan.topics.every(name => /^[a-z0-9-]+$/.test(name)));
	const notes = fs.readFileSync(path.join(root, 'sdd/part5-ai-engineering/dx/release-3.1.1.md'), 'utf8');
	const old = fs.readFileSync(path.join(root, 'sdd/part5-ai-engineering/dx/release-3.0.0.md'), 'utf8');
	assert.ok(old.includes('npm install --save-exact ' + publish.name + '@' + publish.version));
	assert.ok(notes.includes('npm install --save-exact ' + pkg.name + '@' + pkg.version));
	assert.ok(notes.includes('/blob/' + plan.tag + '/docs/guide/upgrade-3.0.md'));
	assert.doesNotMatch(notes, /\/main\/|--preview|@latest/);
});

it('DX-24 双语入口、反馈表单和变更模板都能引导私密报告', () => {
	const read = file => fs.readFileSync(path.join(root, file), 'utf8');
	for (const file of ['README.md', 'README.zh-CN.md']) {
		for (const page of ['CONTRIBUTING.md', 'SECURITY.md']) {
			assert.ok(read(file).includes('https://github.com/fsiaonma/elpis/blob/main/' + page), file + ' ' + page);
		}
	}
	const guide = read('CONTRIBUTING.md');
	for (const step of ['npm ci', 'npm run build', 'npm test', 'npm run lint', 'npm run docs:build', 'npm run verify:quick-start']) {
		assert.ok(guide.includes(step), step);
	}
	assert.match(read('SECURITY.md'), /npm view @fsiaonma\/elpis maintainers --json --registry=https:\/\/registry.npmjs.org/);
	for (const file of ['config.yml', 'bug.yml', 'proposal.yml']) {
		const form = read('.github/ISSUE_TEMPLATE/' + file);
		assert.ok(form.includes('/SECURITY.md'));
		if (file === 'config.yml') assert.match(form, /blank_issues_enabled: false/);
		else for (const id of ['version', 'expected', 'steps', 'privacy']) assert.ok(form.includes('id: ' + id));
	}
	assert.match(read('.github/pull_request_template.md'), /SECURITY\.md/);
});
