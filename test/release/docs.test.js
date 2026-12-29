const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const vm = require('node:vm');

const docs = path.resolve(__dirname, '../../docs');
const read = file => file === 'changelog.md'
	? fs.readFileSync(path.join(docs, '../CHANGELOG.md'), 'utf8').replaceAll('](./docs/', '](#')
	: fs.readFileSync(path.join(docs, file), 'utf8');
const pages = ['changelog.md', ...fs.readdirSync(docs, { recursive: true })
	.filter(file => file.endsWith('.md')).map(file => file.split(path.sep).join('/'))].sort();

describe('文档发布产物', () => {
	it('3.0 维护能力在基础模块之前可见，首页与双语 README 能直达对应指南', () => {
		const site = read('app.js');
		const nav = [...site.matchAll(/path: '([^']+\.md)', label: '([^']+)'/g)].map(([, file, label]) => ({ file, label }));
		const firstModule = nav.findIndex(item => /^(frontend|server)\//.test(item.file));
		assert.ok(firstModule > 0);
		const start = nav.slice(0, firstModule);
		const docsByName = {
			'3.0 新能力': 'guide/whats-new.md', Core: 'guide/core.md', Context: 'guide/context.md',
			RepoMap: 'guide/repomap.md', Sandbox: 'ai/sandbox.md', Observe: 'guide/observe.md', Eval: 'guide/eval.md'
		};
		for (const [name, file] of Object.entries(docsByName)) {
			assert.ok(start.some(item => item.file === file && item.label.includes(name)), name);
			for (const lang of ['../README.md', '../README.zh-CN.md']) {
				assert.ok(read(lang).includes(require('../../package.json').homepage + '#' + file), lang + ' → ' + name);
			}
			assert.ok(read('index.md').includes('](#' + file + ')'), file);
		}
	});

	it('3.0 升级说明与两份 README 都提供可复跑的影响分析和回答纠错路径', () => {
		for (const file of ['../README.md', '../README.zh-CN.md', 'guide/whats-new.md']) {
			const md = read(file);
			for (const text of ['2.2', 'stock.read', 'capability impact stock.read --strict', 'answer-mismatch', 'aiRuntime']) {
				assert.ok(md.includes(text), file + ' → ' + text);
			}
		}
	});

	it('双语 README 的库存示例、Agent 和 Job 使用同一套可执行代码', () => {
		const examples = name => [...read('../' + name).matchAll(/```(sh|ts)\n([\s\S]*?)```/g)]
			.map(match => match[2]);
		const en = examples('README.md');
		assert.deepEqual(examples('README.zh-CN.md'), en);
		const demo = en.find(code => code.includes('node agent.js'));
		assert.ok(demo && demo.includes('node check.js') && demo.includes('capability verify stock.read'));
		assert.ok(demo.includes('npm install --save-exact @fsiaonma/elpis@' + require('../../package.json').version));
	});

	it('3.0 正式日志集中列出升级差异，候选记录不再标为待发布', () => {
		const release = read('changelog.md').split('## 3.0.0 · ')[1].split('\n## ')[0];
		assert.match(release, /2\.2\.0 → 3\.0\.0/);
		for (const change of ['ai.access', 'aiRuntime', 'Knex', 'SSE', 'upgrade-3.0.md']) {
			assert.ok(release.includes(change), change);
		}
		assert.doesNotMatch(read('changelog.md'), /^## 3\.0\.0-rc\..*待发布/m);
	});

	it('V3-08 候选包、预览、单包接入、复验报告和试装入口一致', () => {
		const { version } = require('../../package.json');
		const window = {};
		vm.runInNewContext(read('docs.bundle.js'), { window });
		assert.match(version, /^3\.\d+\.\d+(?:-rc\.\d+(?:\.\d+)?)?$/);
		assert.equal(window.ELPIS_VERSION, version);
		if (version.includes('-rc.')) assert.equal(window.ELPIS_PREVIEW, true);
		const guide = window.DOCS_BUNDLE['guide/upgrade-3.0.md'];
		assert.ok(guide.includes('fsiaonma-elpis-' + version + '.tgz'));
		for (const section of ['发布前试装', '兼容性清单', '回退']) assert.ok(guide.includes('## ' + section));
		assert.ok(window.DOCS_BUNDLE['guide/ai-maintenance.md'].includes('capability snapshot --check'));
		assert.ok(window.DOCS_BUNDLE['guide/benchmark-3.0.md'].includes('独立选型'));
		assert.ok(read('app.js').includes('href="#guide/upgrade-3.0.md"'));
		assert.ok(read('app.js').includes('href="#guide/upgrade-3.0.md#发布前试装"'));
		assert.doesNotMatch(read('app.js'), /github\.io\/elpis-(sandbox|eval|repomap|context|observe)\//);
	});

	it('V3-18 迁移指南列明 AI 生产锁版本、网关协议与应用复验', () => {
		const { packages } = require('../../package-lock.json');
		const guide = read('guide/upgrade-3.0.md');
		for (const dep of ['@langchain/core', '@langchain/langgraph', '@langchain/openai', 'langsmith', 'openai', 'zod']) {
			const locked = dep + '@' + packages['node_modules/' + dep].version;
			assert.ok(guide.includes('`' + locked + '`'), locked);
		}
		for (const term of ['openai-compatible', '/chat/completions', '/embeddings']) {
			assert.ok(guide.includes(term) && read('ai/llm.md').includes(term), term);
		}
		assert.ok(guide.includes('npm audit --omit=dev'));
	});

	it('V3-17 数据库迁移说明与生产依赖一致，保留旧版的风险边界', () => {
		const guide = read('guide/upgrade-3.0.md');
		assert.ok(guide.includes('knex@' + require('knex/package.json').version));
		for (const term of ['Knex.Config', 'Bluebird', 'mysql2', '事务', 'GHSA-4jv9-3563-23j3']) {
			assert.ok(guide.includes(term), term);
		}
		assert.doesNotMatch(read('guide/quick-start.md'), /当前版本的 Knex 类型声明在严格检查下会报错/);
	});

	it('V3-08 工程基准逐项引用原报告，选型与模型增益没有被补成通过', () => {
		const report = require('../../sdd/part5-elpis-3/v3-07-results.json');
		const page = read('guide/benchmark-3.0.md');
		assert.equal(report.engineering, 'passed');
		assert.strictEqual(report.developerChoice, null);
		assert.strictEqual(report.modelGain, null);
		for (const build of report.builds) assert.ok(page.includes(build.revision));
		for (const [group, label] of Object.entries({
			'nest-vue': '普通业务', '2.2': 'Elpis 2.2.0', core: '3.0 Core', harness: 'Core + Harness'
		})) {
			const [a, b] = ['resume', 'radar'].map(project =>
				report.rows.find(item => item.project === project && item.group === group && item.pass));
			assert.ok(page.includes(`| ${label} | ${a.ms} ms | ${b.ms} ms | ${a.observations.declarationBytes} / ${b.observations.declarationBytes} |`));
		}
	});

	it('包、锁文件、更新日志及官网入口版本一致，首页能进入升级指南', () => {
		const { version } = require('../../package.json');
		const lock = require('../../package-lock.json');
		assert.equal(lock.version, version);
		assert.equal(lock.packages[''].version, version);
		const window = {};
		vm.runInNewContext(read('docs.bundle.js'), { window });
		const heading = read('changelog.md').match(/^## (\d+\.\d+\.\d+(?:-rc\.\d+(?:\.\d+)?)?) · (.+)$/m);
		assert.equal(heading[1], version);
		assert.equal(window.ELPIS_PREVIEW, heading[2] === '待发布');
		for (const asset of ['docs.bundle.js', 'app.js', 'styles.css']) {
			assert.ok(read('index.html').includes('./' + asset + '?v=' + version), asset);
		}
		const guide = 'guide/upgrade-2.2.md';
		assert.ok(read('app.js').includes('href="#' + guide + '"'));
		assert.ok(window.DOCS_BUNDLE['changelog.md'].includes('](#' + guide + ')'));
		assert.ok(window.DOCS_BUNDLE[guide].includes('@fsiaonma/elpis@2.2.0'));
	});

	it('官网能提前预览，正式发布同一版本后不再复用预览文档缓存', () => {
		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-docs-'));
		try {
			const site = path.join(tmp, 'docs');
			fs.mkdirSync(site);
			for (const name of ['build.mjs', 'index.html', 'styles.css', 'app.js']) {
				fs.copyFileSync(path.join(docs, name), path.join(site, name));
			}
			fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ version: '2.1.6' }));
			fs.writeFileSync(path.join(tmp, 'CHANGELOG.md'), '## 2.2.0 · 待发布\n');
			execFileSync(process.execPath, [path.join(site, 'build.mjs')]);
			const window = {};
			vm.runInNewContext(fs.readFileSync(path.join(site, 'docs.bundle.js'), 'utf8'), { window });
			assert.equal(window.ELPIS_VERSION, '2.2.0');
			assert.equal(window.ELPIS_PREVIEW, true);
			assert.ok(read('guide/upgrade-2.2.md').includes('### 发布前试装'));
			assert.ok(read('app.js').includes('href="#guide/upgrade-2.2.md#发布前试装"'));
			const bundleUrl = () => fs.readFileSync(path.join(site, 'index.html'), 'utf8')
				.match(/src="(\.\/docs\.bundle\.js\?[^"]+)"/)[1];
			const previewUrl = bundleUrl();
			fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ version: '2.2.0' }));
			fs.writeFileSync(path.join(tmp, 'CHANGELOG.md'), '## 2.2.0 · 2026-12-22\n');
			execFileSync(process.execPath, [path.join(site, 'build.mjs')]);
			const live = {};
			vm.runInNewContext(fs.readFileSync(path.join(site, 'docs.bundle.js'), 'utf8'), { window: live });
			assert.equal(live.ELPIS_VERSION, window.ELPIS_VERSION);
			assert.equal(live.ELPIS_PREVIEW, false);
			assert.notEqual(bundleUrl(), previewUrl);
			const releaseUrl = bundleUrl();
			execFileSync(process.execPath, [path.join(site, 'build.mjs')]);
			assert.equal(bundleUrl(), releaseUrl);
		} finally {
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	});

	it('JSON 示例均可直接解析', () => {
		for (const page of pages) {
			for (const [, json] of read(page).matchAll(/```json\n([\s\S]*?)```/g)) {
				assert.doesNotThrow(() => JSON.parse(json), page);
			}
		}
	});

	it('HTTP 指南的 SSE 示例可逐条解析，done 与此前的步骤和回答一致', () => {
		const block = read('ai/api.md').match(/```text\n(event: step[\s\S]*?)```/)[1];
		const events = block.trim().split('\n\n').map(row => {
			const [, event, data] = row.match(/^event: (\w+)\ndata: (.+)$/);
			return { event, data: JSON.parse(data) };
		});
		const last = events.pop();
		assert.equal(last.event, 'done');
		assert.equal(last.data.success, true);
		const steps = events.filter(e => e.event === 'step').map(e => e.data);
		assert.deepEqual(last.data.data.steps, steps);
		assert.equal(last.data.data.output, events.filter(e => e.event === 'delta').map(e => e.data.content).join(''));
	});

	it('站点版本、导航、正文及站内 Markdown 链接与源码一致', () => {
		const window = {};
		vm.runInNewContext(read('docs.bundle.js'), { window });
		assert.equal(window.ELPIS_VERSION, require('../../package.json').version);
		assert.deepEqual(Object.keys(window.DOCS_BUNDLE).sort(), pages);
		const nav = [...read('app.js').matchAll(/path: '([^']+\.md)'/g)].map(match => match[1]);
		assert.deepEqual(nav.sort(), pages);
		for (const page of pages) {
			const md = read(page);
			assert.ok(window.DOCS_BUNDLE[page] === md, page + ' 需要重新执行 npm run docs:build');
			for (const [, target] of md.matchAll(/\]\(#([^)]+\.md)\)/g)) {
				assert.ok(pages.includes(target), page + ' → ' + target);
			}
		}
	});
});
