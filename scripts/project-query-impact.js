// 仅用于受信的开发副本。明确指定两个已编译的分析项目，应用 CLI 不加载此脚本。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadCapabilityDefinition, createCapabilitySnapshot } = require('@fsiaonma/elpis/nest');
const { checkFile } = require('../dist/capability-files');

const [repoMapDir, contextDir] = process.argv.slice(2);
assert.ok(repoMapDir && contextDir, 'Specify built RepoMap and Context directories');
const repoMap = file => require(path.resolve(repoMapDir, 'dist', file));
const context = file => require(path.resolve(contextDir, 'dist', file));

async function collect(reader, view) {
	const target = view.implementation.split('#')[0];
	const report = await repoMap('analyzers/static').runStaticAnalysis(reader, 'zh');
	const deps = report.sections.dependencies;
	assert.equal(deps.status, 'ready');
	const graph = report.graphs.find(g => g.kind === 'dependencies' && g.id === deps.data.graphId);
	const paths = new Map(graph.nodes.filter(n => n.kind === 'file').map(n => [n.id, n.path]));
	const imports = [];
	for (const edge of graph.edges.filter(e => paths.get(e.to) === target)) {
		const from = paths.get(edge.from);
		const claim = report.claims.find(c => c.id === edge.claimId && c.source === 'static');
		assert.ok(deps.claimIds.includes(claim.id));
		const ref = claim.evidence.find(ev => ev.file === from);
		const line = ref.startLine;
		assert.ok((await reader.readLines(from))[line - 1].includes("from './project-query'"));
		imports.push({ from, claimId: claim.id, line });
	}
	assert.ok(imports.length, 'No verified dependency on ProjectQuery');

	// 业务含义由应用审查。Context 负责验证引用和原文，引用失败时不发布残缺材料。
	const notes = [
		['business_rule', '项目摘要的首页字段只在显式开启时返回', view.rules, '`includeHomePage: true` 另允许 `homePage`'],
		['decision', '保留旧菜单，摘要策略不覆盖旧路由', view.evidence, '保留 `menu`，新策略不会自动保护旧路由'],
		['business_scenario', '核对两路字段与模型回填', view.verify, '同一处字段规则控制 HTTP、注册的 Skill 和模型回填']
	];
	const candidates = [];
	for (const [category, title, file, snippet] of notes) {
		const lines = await reader.readLines(file);
		const indexes = lines.flatMap((line, i) => line.includes(snippet) ? [i + 1] : []);
		assert.equal(indexes.length, 1, 'Review the citation for ' + category);
		const sourceType = file === view.verify ? 'static' : 'documented';
		const createdAt = reader.manifest.createdAt;
		candidates.push({
			id: view.id + '.' + category, title, category, description: title,
			sourceType, status: 'verified', confidence: 1, createdAt, updatedAt: createdAt,
			evidence: [{ file, startLine: indexes[0], endLine: indexes[0], snippet, sourceType }]
		});
	}
	const { accepted, rejected } = await context('knowledge/validate-knowledge')
		.validateKnowledgeBatch(candidates, reader, { quoteRequired: true, allowedSourceTypes: ['documented', 'static'] });
	assert.equal(rejected.length, 0);
	assert.equal(accepted.length, notes.length);
	const knowledge = accepted.map(item => ({
		category: item.category, title: item.title, line: item.evidence[0].startLine
	}));
	return { id: view.id, imports, knowledge };
}

async function build() {
	const view = loadCapabilityDefinition('project.query');
	const work = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-impact-build-'));
	const source = path.join(work, 'source');
	const destDir = path.join(work, 'snapshot');
	try {
		const files = [
			view.implementation.split('#')[0], 'examples/project-query/app/modules/project-query/project-query.module.ts',
			view.rules, view.evidence, view.verify
		];
		for (const file of files) {
			assert.equal(checkFile(file), 'present');
			assert.ok(!file.includes('#'));
			const dest = path.join(source, file);
			fs.mkdirSync(path.dirname(dest), { recursive: true });
			fs.copyFileSync(file, dest);
		}
		await repoMap('repo/snapshot').createSnapshot({ kind: 'local', path: source }, {
			destDir, limits: { maxFiles: files.length, maxFileBytes: 1048576, maxTotalBytes: 5242880 }, cloneTimeoutMs: 10000
		});
		const reader = await repoMap('repo/snapshot-reader').openSnapshot(destDir);
		const row = await collect(reader, view);
		const result = createCapabilitySnapshot(view, row, file => {
			assert.ok(reader.file(file));
			return fs.readFileSync(path.join(destDir, 'files', file));
		});
		console.log(JSON.stringify({ version: 1, items: [result] }, null, 2));
	} finally {
		fs.rmSync(work, { recursive: true, force: true });
	}
}
build().catch(error => { console.error(error.message); process.exitCode = 1; });
