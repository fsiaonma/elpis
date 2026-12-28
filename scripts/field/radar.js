const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { diagnostics } = require('../compat/verify');
const check = require('./checks');

async function radar({ api, core, harness, cli }) {
	const id = 'news.deduplicate';
	const definition = core ? api.loadCapabilityDefinition(id) : null;
	const file = core ? definition.implementation.split('#')[0] : 'lib/rank.mjs';
	const code = fs.readFileSync(file, 'utf8');
	const tests = fs.readFileSync('test/rank.test.mjs', 'utf8');
	assert.ok(tests.includes('merges URL variants') && tests.includes('keeps distinct dates and patch releases'));
	assert.ok(fs.readFileSync('lib/store.mjs', 'utf8').includes("from './rank.mjs'"));
	if (harness) {
		fs.writeFileSync('lib/new-consumer.mjs', "export { rank } from './rank.mjs';");
		assert.equal(cli('snapshot', '--check').state, 'stale');
		const updated = cli('snapshot');
		assert.ok(updated.items[0].imports.some(edge => edge.from === 'lib/new-consumer.mjs'));
		fs.writeFileSync('elpis.impact.json', JSON.stringify(updated));
		assert.equal(cli('snapshot', '--check').state, 'matched');
	}
	const at = Date.parse('2026-12-16T00:45:00+08:00');
	const sample = { sourceId: 'example', sourceName: 'Example', publishedAt: '2026-12-15',
		title: 'Release notes', summary: 'Update', category: '编程工具', kind: '官方' };
	async function evaluate(label) {
		const { rank } = await import(pathToFileURL(path.resolve(file)).href + '?' + label);
		const execute = rows => rank(rows, { now: at });
		const binding = core && api.bindCapability(definition, {
			parse: items => items, authorize: (_, actor) => actor === 'editor', execute, present: rows => rows
		});
		const apply = rows => core ? binding.invoke(rows, 'editor') : execute(rows);
		const variants = await apply([
			{ ...sample, url: 'https://example.org/post?a=1&utm_source=rss', firstSeenAt: '2026-12-14T12:00:00Z' },
			{ ...sample, title: 'Edited note', url: 'https://example.org/post?a=1', firstSeenAt: '2026-12-15T13:00:00Z' }
		]);
		const patches = await apply(['2.1.1', '2.1.2'].map(version => ({
			...sample, url: 'https://docs.example.org/changelog/', version
		})));
		return check.ranking(variants, patches);
	}

	// 一次只改动临时副本的一处匹配键。两个错误保持独立，恢复后重新加载源文件。
	const marker = "const linkKey = 'link:' + link.key + at;";
	const canonical = 'key: host + path + url.search,';
	assert.equal(code.split(marker).length, 2);
	assert.equal(code.split(canonical).length, 2);
	try {
		fs.writeFileSync(file, code.replace(canonical, 'key: value,'));
		assert.deepEqual(await evaluate('miss'), { variants: false, patches: true });
		fs.writeFileSync(file, code.replace(marker, "const linkKey = 'link:' + link.key;"));
		assert.deepEqual(await evaluate('merge'), { variants: true, patches: false });
	} finally {
		fs.writeFileSync(file, code);
	}
	assert.deepEqual(await evaluate('restored'), { variants: true, patches: true });
	const log = execFileSync(process.execPath, ['--test', 'test/rank.test.mjs'], { encoding: 'utf8', timeout: 15000 });
	const { counts } = diagnostics(log);
	assert.ok(counts.tests > 0 && counts.pass === counts.tests);
	if (harness) assert.equal(cli('snapshot', '--check').state, 'matched');
	return { mutationsCaught: 2, restored: true, restoredTests: counts.pass, snapshotRenewed: harness };
}

module.exports = radar;
