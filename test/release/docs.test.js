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
	it('维护能力在基础模块之前可见，首页与双语 README 能直达对应指南', () => {
		const site = read('app.js');
		const nav = [...site.matchAll(/path: '([^']+\.md)', label: '([^']+)'/g)].map(([, file, label]) => ({ file, label }));
		const firstModule = nav.findIndex(item => /^(frontend|server)\//.test(item.file));
		assert.ok(firstModule > 0);
		const start = nav.slice(0, firstModule);
		const docsByName = {
			'开发与维护工具': 'guide/whats-new.md', Core: 'guide/core.md', Context: 'guide/context.md',
			RepoMap: 'guide/repomap.md', Sandbox: 'ai/sandbox.md', Observe: 'guide/observe.md', Eval: 'guide/eval.md'
		};
		for (const [name, file] of Object.entries(docsByName)) {
			assert.ok(start.some(item => item.file === file && item.label.includes(name)), name);
			for (const lang of ['../README.md', '../README.zh-CN.md']) {
				const prefix = lang === '../README.md' && file !== 'guide/whats-new.md' ? 'en/' : '';
				assert.ok(read(lang).includes(require('../../package.json').homepage + prefix + '#' + file), lang + ' → ' + name);
			}
			assert.ok(read('index.md').includes('](#' + file + ')'), file);
		}
	});

	it('维护工具将影响分析和纠错实验引向实践，双语 README 保留复验路径', () => {
		const changes = read('guide/whats-new.md');
		for (const id of ['从库存例子开始', '变更前查影响', 'stock-question']) {
			assert.ok(changes.includes('#guide/ai-maintenance.md#' + id));
		}
		for (const file of ['../README.md', '../README.zh-CN.md', 'guide/whats-new.md']) {
			for (const text of ['upgrade-3.0.md', 'aiRuntime']) assert.ok(read(file).includes(text), file + ' → ' + text);
		}
		for (const file of ['../README.md', '../README.zh-CN.md', 'guide/ai-maintenance.md']) {
			for (const text of ['stock.read', 'capability impact stock.read --strict', 'answer-mismatch']) {
				assert.ok(read(file).includes(text), file + ' → ' + text);
			}
		}
	});

	it('双语 README 先介绍全栈框架，页面入口与快速开始一致', () => {
		const { parseGuide } = require('../../scripts/quick-start/guide');
		const server = parseGuide(read('guide/quick-start.md')).files.get('server.js');
		for (const [file, prefix] of [['../README.md', 'en/'], ['../README.zh-CN.md', '']]) {
			const body = read(file);
			const intro = body.split(/^## /m)[0];
			assert.match(intro, /^# (?:<img [^>]+> )?Elpis$/m, file);
			assert.doesNotMatch(body, /^\s*\|.*\|\s*$|<table\b/im, file);
			const site = require('../../package.json').homepage;
			for (const route of [prefix ? 'en/home/' : '', prefix + '#index.md', prefix + '#guide/quick-start.md', prefix + 'applications/']) {
				assert.ok(intro.includes('](' + site + route + ')'), file + ' → ' + route);
			}
			for (const term of ['TypeScript', prefix ? 'full-stack' : '全栈', 'Web', 'AI']) {
				assert.ok(intro.includes(term), file + ' → ' + term);
			}
			const beforeSetup = body.split('```')[0];
			for (const route of ['#guide/crud.md', '#guide/first-agent.md', '#guide/adopt.md']) {
				assert.ok(beforeSetup.includes(route), file + ' → ' + route);
			}
			assert.ok(body.includes('](./CHANGELOG.md)'), file);
			const copy = body.replace(/\]\([^)]+\)/g, ']');
			assert.doesNotMatch(copy, /@fsiaonma\/elpis@|fsiaonma-elpis-[\d.]|(?:^##.*?|Elpis )\bv?\d+\.\d+|\b3\.1\.0\b/m, file);
			assert.ok(!body.includes('harness-lab/'), file);
			const overview = body.split('<details>')[0];
			for (const term of ['Vue', 'Vite', 'NestJS', 'LangGraph', prefix + '#guide/capability.md']) {
				assert.ok(overview.includes(term), file + ' → ' + term);
			}
			assert.ok(body.includes('```js\n' + server + '```'), file + ' → server.js');
		}
	});

	it('双语 README 在展开示例前能直接查到库存规则、实现和测试', () => {
		const dir = './examples/stock/';
		const manifest = dir + 'elpis.capabilities.json';
		const [stock] = JSON.parse(read('../' + manifest));
		for (const file of ['../README.md', '../README.zh-CN.md']) {
			const overview = read(file).split('<details>')[0];
			assert.ok(overview.includes(stock.id), file);
			for (const target of [manifest, dir + stock.rules, dir + stock.implementation.split('#')[0], dir + stock.verify]) {
				assert.ok(overview.includes('](https://github.com/fsiaonma/elpis/blob/main/' + target.slice(2) + ')'), file + ' → ' + target);
			}
		}
	});

	it('双语 README 的页面、库存示例、Agent 和 Job 使用同一套可执行代码', () => {
		const examples = name => [...read('../' + name).matchAll(/```(bash|sh|ts|js)\n([\s\S]*?)```/g)]
			.map(match => match[2]);
		const en = examples('README.md');
		assert.deepEqual(examples('README.zh-CN.md'), en);
		assert.equal(en[0], 'npm init -y\nnpm install --save-exact @fsiaonma/elpis\n');
		const demo = en.find(code => code.includes('node agent.js'));
		assert.ok(demo && demo.includes('node check.js') && demo.includes('capability verify stock.read'));
		assert.ok(demo.includes('cp -R ../elpis/examples/stock ./stock'));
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
		assert.ok(window.DOCS_BUNDLE['changelog.md'].includes(
			'https://github.com/fsiaonma/elpis/blob/v' + version + '/DEVELOPMENT.md'));
		const currentHeading = '从-300-或-220-升级到-' + version.replaceAll('.', '');
		for (const previous of ['从-220-升级到-300', '从-300-或-220-升级到-310']) {
			assert.match(read('app.js'), new RegExp(`'${previous}'\\s*:\\s*'${currentHeading}'`));
		}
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
		const report = require('../../sdd/part5-ai-engineering/release/v3-07-results.json');
		const page = read('../sdd/part5-ai-engineering/dx/dx-03-benchmark.md');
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
			const bundled = window.DOCS_BUNDLE[page];
			// The source archive keeps its relative link. Only the website resolves it to the release tag.
			const source = page === 'changelog.md'
				? bundled.replaceAll('](https://github.com/fsiaonma/elpis/blob/v' + window.ELPIS_VERSION + '/DEVELOPMENT.md)', '](./DEVELOPMENT.md)')
				: bundled;
			assert.ok(source === md, page + ' 需要重新执行 npm run docs:build');
			for (const [, target] of md.matchAll(/\]\(#([^)]+\.md)\)/g)) {
				assert.ok(pages.includes(target), page + ' → ' + target);
			}
		}
	});
});

// 直接执行站点的导航配置和阅读顺序，避免在用例里另写一份过滤规则。
function siteNavigation() {
	const source = read('app.js').match(/const DOC_SECTIONS = [\s\S]+?(?=const DIAGRAMS = )/)[0];
	return vm.runInNewContext(source + '({ DOC_SECTIONS, READING_ORDER, ANCHORS, HOME_TARGETS })');
}

describe('DX-03 官网阅读路径', () => {
	it('总览先区分两类 Agent，再解释维护和执行，保留全部历史图解', () => {
		const diagrams = vm.runInNewContext(read('app.js').match(/const DIAGRAMS = (\[[\s\S]*?\n  \]);/)[1]);
		const ids = Array.from(diagrams, d => 'fig-' + d.id);
		const old = require('../../sdd/part5-ai-engineering/website/anchors.json')['index.md'].filter(id => id.startsWith('fig-'));
		assert.deepEqual(ids.slice(0, 4), ['fig-architecture', 'fig-maintenance', 'fig-core', 'fig-loop']);
		assert.deepEqual(ids.slice().sort(), [...old, 'fig-maintenance', 'fig-core'].sort());
		const concepts = [
			['编程助手', '应用内 Agent', 'Capability', 'aiRuntime: false'],
			['Context', 'RepoMap', '--strict', 'Observe', 'Eval', 'runId'],
			['stock.invoke', 'parse', 'authorize', 'execute', 'present', '拒绝'],
		];
		for (const [i, words] of concepts.entries()) {
			const d = diagrams[i];
			assert.ok(pages.includes(d.doc));
			for (const { src, size } of [d, d.compact]) {
				const svg = read(src);
				assert.ok(svg.includes('viewBox="0 0 ' + size.join(' ') + '"'), src);
				for (const word of words) assert.ok(svg.includes(word), src + ' ' + word);
			}
		}
	});

	it('总览所有流程图共用明暗主题，并提供独立的窄屏布局', () => {
		const diagrams = vm.runInNewContext(read('app.js').match(/const DIAGRAMS = (\[[\s\S]*?\n  \]);/)[1]);
		const palette = read('assets/architecture.svg').match(/<style>[\s\S]*?<\/style>/)[0];
		const topics = [
			'编程助手', 'RepoMap', 'stock.invoke', 'observe', 'ai.access', 'ToolRegistry', 'topK',
			'invoke_agent', 'streamRun', 'serverStart', 'ApiSignGuard', 'schemaConfig', 'mergeWith', 'moduleType',
		];
		assert.equal(diagrams.length, topics.length);
		assert.match(palette, /prefers-color-scheme/);
		for (const [index, item] of diagrams.entries()) {
			assert.ok(item.compact, item.src);
			for (const { src, size } of [item, item.compact]) {
				const svg = read(src);
				assert.ok(svg.includes(palette), src);
				assert.ok(svg.includes('viewBox="0 0 ' + size.join(' ') + '"'), src);
				assert.ok(svg.includes(topics[index]), src);
				assert.ok(svg.includes('FIG. ' + String(index + 1).padStart(2, '0')), src);
				assert.match(svg, /<linearGradient/);
				assert.match(svg, /<desc>.+<\/desc>/);
				assert.equal(size[0] < size[1], src === item.compact.src, src);
				assert.doesNotMatch(svg, /<script|<foreignObject|<image\b/);
			}
		}
	});

	it('八个栏目按用途排列，业务声明与执行绑定独立于五项维护工具', () => {
		const { DOC_SECTIONS: nav } = siteNavigation();
		assert.deepEqual(Array.from(nav, s => s.label), [
			'开始使用', '业务能力', 'AI 开发与维护', '传统应用开发', 'AI 应用开发', '实践教程', '参考手册', '版本与社区'
		]);
		const paths = index => Array.from(nav[index].items, i => i.path);
		assert.deepEqual(paths(1), ['guide/capability.md', 'guide/core.md']);
		assert.deepEqual(paths(2), ['guide/context.md', 'guide/repomap.md', 'ai/sandbox.md', 'guide/observe.md', 'guide/eval.md']);
		assert.ok(paths(0).includes('guide/collaboration.md'));
		assert.ok(paths(5).includes('guide/ai-maintenance.md'));
		for (const file of ['ai/api.md', 'ai/llm.md', 'guide/config.md', 'server/builtin-api.md', 'frontend/schema-form.md']) {
			assert.ok(paths(6).includes(file), file);
		}
	});

	it('两份首页都能选择三种任务、协作与架构，业务回放退出首页', () => {
		const home = read('app.js').split('function renderHome()')[1].split('/* ---------- Markdown Docs')[0];
		for (const text of [home, read('index.md')]) {
			for (const file of ['guide/quick-start.md', 'guide/collaboration.md', 'guide/capability.md', 'ai/overview.md', 'index.md#fig-architecture']) {
				assert.ok(text.includes('#' + file), file);
			}
			assert.doesNotMatch(text, /stock\.read|库存|renderStock|schema-demo-body|agent-demo-body|APPLICATIONS|benchmark-3\.0/);
		}
		for (const value of ['npm run build:dev', 'npm run dev', 'http://127.0.0.1:8080/']) {
			assert.ok(home.includes('data-copy="' + value + '"'), value);
		}
	});

	it('三份历史资料可定位，默认路径不展示实验项目和旧联动命令', () => {
		const { READING_ORDER: order } = siteNavigation();
		const archived = ['guide/benchmark-3.0.md', 'guide/harness-integration.md', 'guide/upgrade-2.2.md'];
		assert.deepEqual(Array.from(order, i => i.path).sort(), pages.filter(file => !archived.includes(file)));
		const report = read('guide/benchmark-3.0.md');
		for (const file of ['v3-07.md', 'v3-07-results.json', 'v3-15.md', 'v3-15-results.json']) assert.ok(report.includes(file));
		assert.doesNotMatch(report + read('app.js') + read('guide/harness-integration.md'), /Resume Studio|AI Radar|verify:v3-07|elpis-demo\/|git clone/);
		assert.match(read('guide/harness-integration.md'), /harness\/index.html#\/zh/);
	});

	it('承接 DX-02 确认的历史标题，候选版旧入口提供当时的发布记录', () => {
		const site = read('app.js');
		const { ANCHORS: aliases, HOME_TARGETS: home } = siteNavigation();
		const rows = [...read('../sdd/part5-ai-engineering/dx/dx-02-checks.md').matchAll(/^\| [^|]+ \| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \| 缺定位 \|/gm)];
		assert.equal(rows.length, 14);
		for (const [, file, id, target] of rows) {
			assert.equal(aliases[file][id], aliases[file][target] || target, file + '#' + id);
		}
		assert.equal(aliases['ai/overview.md']['五分钟跑通'], '运行前的准备');
		assert.equal(aliases['frontend/model.md'].projectjdjs, 'projectmainjs');
		for (const id of ['stock-question', 'stock-evidence', 'schema-demo-body', 'agent-demo-body', 'replay-trace']) {
			const page = id.startsWith('stock-') ? 'guide/ai-maintenance.md' : 'guide/examples.md';
			assert.equal(home[id], page + '#' + id);
			assert.ok((read(page) + site).includes('id="' + id + '"'), id);
		}
		assert.match(site, /blob\/v3\.0\.0\/CHANGELOG\.md/);
	});
});

describe('DX-04 编程助手协作', () => {
	const guide = read('guide/collaboration.md');
	const paths = [
		['创建传统应用', 'guide/quick-start.md', ['aiRuntime: false', 'Mina', '签名', '445']],
		['分析已有变更', 'guide/repomap.md', ['--strict', 'stale', 'src/report.js', 'check.js']],
		['给应用增加 Agent', 'guide/ai-maintenance.md#从普通服务接入-agent',
			['read-stock', '零读取', 'answer-mismatch', 'A1 库存 7']]
	];

	for (const [title, target, evidence] of paths) {
		it(title + '的提问和确认分开复制，能找到练习和判断依据', () => {
			const section = guide.split('### ' + title + '\n')[1]?.split(/\n#{2,3} /)[0];
			assert.ok(section, title);
			const turns = [...section.matchAll(/^```text\n([\s\S]*?)\n```$/gm)];
			assert.equal(turns.length, 2);
			assert.match(turns[0][1], /只读/);
			assert.match(turns[0][1], /等我确认/);
			assert.match(turns[1][1], /确认/);
			assert.ok(section.includes('](#' + target + ')'), target);
			for (const text of evidence) assert.ok(section.includes(text), text);
		});
	}

	it('保留原入口，协作页的练习能反查对应对话', () => {
		for (const title of ['先选一个任务', '第一次对话']) assert.ok(guide.includes('## ' + title + '\n'));
		for (const [title, target] of paths) {
			const link = '#guide/collaboration.md#' + title.toLowerCase().replaceAll(' ', '-');
			assert.ok(guide.includes(link), link);
			assert.ok(read(target.split('#')[0]).includes(link), link);
		}
	});
});

describe('DX-05 业务能力', () => {
	it('从业务问题到核验命令、共享执行和验收，细节可以在参考手册单独查找', () => {
		const reference = 'guide/capability-reference.md';
		const nav = siteNavigation().DOC_SECTIONS;
		assert.ok(nav.find(section => section.label === '参考手册').items.some(item => item.path === reference));
		const guide = read('guide/capability.md');
		for (const file of [reference, 'guide/core.md', 'guide/ai-maintenance.md']) {
			assert.ok(guide.includes('](#' + file + ')'), file);
		}
		for (const command of ['capability list', 'capability show stock.read', 'capability verify stock.read', 'node check.js', 'node agent.js']) {
			assert.ok(guide.includes(command), command);
		}
		assert.ok(guide.includes('not-run'));
		for (const name of ['queryCapability', 'expectedRevision', 'unmarked', 'matched', 'INCOMPLETE_REFERENCES']) {
			assert.ok(read(reference).includes(name), name);
		}
	});

	it('HTTP 与 Skill 的接入点指回共用执行规则，身份由服务端提供', () => {
		for (const page of ['server/controller.md', 'server/service.md', 'server/auth.md', 'ai/skill.md']) {
			assert.ok(read(page).includes('](#guide/core.md'), page);
		}
		const skill = read('ai/skill.md');
		assert.match(skill, /ai\.access/);
		assert.doesNotMatch(skill, /经 HTTP 接口运行时为空对象|node_modules\/@fsiaonma\/elpis\/dist/);
	});
});

describe('DX-06 五项维护指南', () => {
	for (const file of ['guide/context', 'guide/repomap', 'ai/sandbox', 'guide/observe', 'guide/eval']) {
		it(file + ' 有独立任务、预期和参考入口', () => {
			const page = read(file + '.md');
			assert.match(page, /## 交给编程助手[\s\S]*?```text\n[^\n]+[\s\S]*?```/);
			assert.ok(page.includes('](#guide/maintenance-reference.md#' + file.split('/')[1] + ')'));
			assert.ok(read('guide/maintenance-reference.md').includes('](#' + file + '.md)'));
		});
	}
});

it('DX-09 保持应用入口和签名，教程文件通过 Vue 编译', () => {
	const guide = read('guide/crud.md');
	assert.match(guide, /aiRuntime: false/);
	const vue = guide.split('```vue\n')[1].split('```')[0];
	const { parse, compileScript, compileTemplate } = require('vue/compiler-sfc');
	const { descriptor, errors } = parse(vue);
	assert.deepEqual(errors, []);
	assert.match(compileScript(descriptor, { id: 'notes' }).content, /\$elpisCurl/);
	assert.deepEqual(compileTemplate({ source: descriptor.template.content, id: 'notes', filename: 'notes.vue' }).errors, []);
	const api = guide.split('```ts\n')[1].split('```')[0];
	for (const verb of ['Get', 'Post', 'Put', 'Delete']) assert.ok(api.includes('@' + verb + '('));
	assert.ok(api.includes('class HelloController'));
});

it('DX-12 助手接入指南提供非脚本入口、只读命令和需授权动作', () => {
	const page = read('guide/assistant.md');
	const sample = page.split('```md\n')[1].split('```')[0];
	for (const action of ['--help', 'capability list', 'capability show', 'capability verify', '--strict', 'not-run']) {
		assert.ok(sample.includes(action), action);
	}
	assert.ok(sample.includes('授权') && sample.includes('未知'));
	for (const [, file] of page.matchAll(/https:\/\/raw.githubusercontent.com\/fsiaonma\/elpis\/main\/docs\/([\w/-]+\.md)/g)) {
		assert.ok(read(file).startsWith('# '), file);
	}
	assert.ok(page.includes('node_modules/@fsiaonma/elpis/docs/guide/ai-maintenance.md'));
});

it('DX-19 两种语言首屏能直接选择体验、接入或创建，演示结果一致', () => {
	const files = ['../README.md', '../README.zh-CN.md'].map(read);
	for (const body of files) {
		const intro = body.split('```sh')[0];
		for (const path of ['https://github.com/fsiaonma/elpis/blob/main/examples/stock/README.md', '#guide/adopt.md', '#guide/assistant.md', '#guide/crud.md', '#guide/first-agent.md']) {
			assert.ok(intro.includes(path), path);
		}
		assert.ok(intro.includes('aiRuntime: false'));
		assert.match(body, /stock\.read OK\nstock\.read binding matched\nstock\.read trace saved\nstock\.read failed -> succeeded\nstock\.read answer-mismatch -> passed \(fixed\)/);
	}
});

it('DX-20 英文导航、排错与操作使用当前教程的同一份代码', () => {
	const en = read('en/index.html');
	assert.match(read('app.js'), /en\/index\.html/);
	assert.match(en, /lang="en"/);
	assert.match(en, /type="search"/);
	const files = ['quick-start', 'crud', 'first-agent', 'adopt', 'ai-maintenance'];
	for (const name of files) {
		const file = 'guide/' + name + '.md';
		assert.ok(en.includes('id="' + file + '"') && en.includes('href="#' + file + '"'), file);
		const blocks = [...read(file).matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)];
		for (const [i, [, lang, source]] of blocks.entries()) {
			if (lang === 'text' || (name === 'ai-maintenance' && i > 0)) continue;
			const escaped = source.trimEnd().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
			assert.ok(en.includes('<code>' + escaped + '</code>'), file + ' ' + i);
		}
	}
	for (const term of ['445', '500', 'unavailable', 'not-run', 'stale', 'answer-mismatch', 'SANDBOX_FORBIDDEN', 'execution', 'persistence']) {
		assert.ok(en.includes(term), term);
	}
});

it('DX-21 首屏提供离线正文、原文和索引，Markdown 不再依赖远端脚本', () => {
	const home = read('index.html');
	assert.match(home, /<noscript>[\s\S]*?read\/index\.html[\s\S]*?<\/noscript>/);
	assert.doesNotMatch(home, /src="https:[^"]*marked/);
	const staticPage = read('read/index.html');
	for (const file of ['guide/quick-start.md', 'guide/adopt.md', 'guide/first-agent.md', 'guide/crud.md']) {
		assert.ok(staticPage.includes('id="' + file + '"') && staticPage.includes('href="../' + file + '"'));
	}
	for (const expected of ['npm run build:dev', 'api/hello', '445', 'price OK', 'node run.js']) {
		assert.ok(staticPage.includes(expected));
	}
	assert.doesNotMatch(staticPage, /<script\b/i);
	for (const suffix of ['', 'read/', 'en/']) assert.ok(read('sitemap.xml').includes('<loc>https://fsiaonma.github.io/elpis/' + suffix + '</loc>'));
});
