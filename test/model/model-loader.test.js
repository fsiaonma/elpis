const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const loadModelList = require('../../model/index.js');

const { parseModelFile } = loadModelList;

function writeModelRepo(root) {
	const files = {
		'model/shop/model.js': 'module.exports = { name: "shop", menu: [ { key: "a", name: "A" } ] };',
		'model/shop/project/jd.js': 'module.exports = { name: "jd", menu: [ { key: "a", name: "A-jd" }, { key: "b", name: "B" } ] };',
		'model/shop/project/pdd.js': 'module.exports = { name: "pdd" };',
		'model/course/model.js': 'module.exports = { name: "course" };',
		'model/course/project/bilibili.js': 'module.exports = { name: "bilibili" };',
		'model/index.js': 'module.exports = {};'
	};
	Object.keys(files).forEach(file => {
		const target = path.join(root, file);
		fs.mkdirSync(path.dirname(target), { recursive: true });
		fs.writeFileSync(target, files[file]);
	});
}

function summarize(modelList) {
	return modelList
		.map(item => ({ model: item.model?.key, projects: Object.keys(item.project ?? {}).sort() }))
		.sort((a, b) => String(a.model).localeCompare(String(b.model)));
}

describe('E6 model 加载不依赖路径分隔符', function() {
	const originalCwd = process.cwd();
	let tmpRoot;

	before(() => {
		tmpRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-model-')));
	});

	after(() => {
		process.chdir(originalCwd);
		fs.rmSync(tmpRoot, { recursive: true, force: true });
	});

	const expected = [
		{ model: 'course', projects: [ 'bilibili' ] },
		{ model: 'shop', projects: [ 'jd', 'pdd' ] }
	];

	it('parseModelFile：正斜杠与反斜杠得到相同的 key', () => {
		[ '/', '\\' ].forEach(sep => {
			assert.deepStrictEqual(parseModelFile([ 'shop', 'model.js' ].join(sep)), { type: 'model', modelKey: 'shop' });
			assert.deepStrictEqual(
				parseModelFile([ 'shop', 'project', 'jd.js' ].join(sep)),
				{ type: 'project', modelKey: 'shop', projKey: 'jd' }
			);
		});
	});

	it('常规目录：key 与继承结果', () => {
		const root = path.join(tmpRoot, 'plain');
		writeModelRepo(root);
		process.chdir(root);

		const modelList = loadModelList({});
		assert.deepStrictEqual(summarize(modelList), expected);

		const shop = modelList.find(item => item.model.key === 'shop');
		assert.strictEqual(shop.project.jd.key, 'jd');
		assert.strictEqual(shop.project.jd.modelKey, 'shop');
		assert.deepStrictEqual(shop.project.jd.menu, [ { key: 'a', name: 'A-jd' }, { key: 'b', name: 'B' } ]);
		assert.deepStrictEqual(shop.project.pdd.menu, [ { key: 'a', name: 'A' } ]);
	});

	it('仓库所在路径里更早出现 /model/ 和 /project/ 时，key 不受影响', () => {
		const root = path.join(tmpRoot, 'model', 'team', 'project', 'repo');
		writeModelRepo(root);
		process.chdir(root);

		assert.deepStrictEqual(summarize(loadModelList({})), expected);
	});

	it('仓库所在路径里带 index.js 字样时仍能加载', () => {
		const root = path.join(tmpRoot, 'my-index.js-notes', 'repo');
		writeModelRepo(root);
		process.chdir(root);

		assert.deepStrictEqual(summarize(loadModelList({})), expected);
	});
});
