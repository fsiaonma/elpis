const assert = require('assert');
const fs = require('fs');
const path = require('path');
const glob = require('glob');

const pagesDir = path.resolve(__dirname, '../../app/pages');

describe('E7 dashboard 语言可配置', function() {
	let i18n;

	before(async () => {
		i18n = await import(path.join(pagesDir, 'common/i18n-messages.js'));
	});

	it('中文与英文两套文案的 key 完全一致，且没有空文案', () => {
		const zhKeys = Object.keys(i18n.messages['zh-cn']).sort();
		const enKeys = Object.keys(i18n.messages.en).sort();
		assert.deepStrictEqual(enKeys, zhKeys);
		[ 'zh-cn', 'en' ].forEach(locale => {
			zhKeys.forEach(key => assert(i18n.messages[locale][key].length > 0, `${locale} ${key}`));
		});
	});

	it('英文文案里没有中文', () => {
		Object.keys(i18n.messages.en).forEach(key => {
			assert(!/[\u4e00-\u9fff]/.test(i18n.messages.en[key]), key);
		});
	});

	it('不配置或写了认不出的语言时为中文', () => {
		[ undefined, null, '', 'fr', 'zh', 'zh-CN', 'zh_cn' ].forEach(value => {
			assert.strictEqual(i18n.normalizeLocale(value), 'zh-cn');
		});
		[ 'en', 'EN', 'en-US', 'en_GB' ].forEach(value => {
			assert.strictEqual(i18n.normalizeLocale(value), 'en');
		});
		assert.strictEqual(i18n.translate(undefined, 'table.operation'), '操作');
		assert.strictEqual(i18n.translate('en', 'table.operation'), 'Actions');
	});

	it('中文文案与改动前写死的内容一致', () => {
		assert.strictEqual(i18n.translate('zh-cn', 'table.removeConfirm', { key: 'id', value: 7 }), '确认删除 id 为：7 数据？');
		assert.strictEqual(i18n.translate('zh-cn', 'form.minLength', { value: 3 }), '最小长度: 3');
		assert.strictEqual(i18n.translate('zh-cn', 'valid.type', { type: 'string' }), '类型必须为 string');
		assert.strictEqual(i18n.translate('zh-cn', 'search.rangeStart'), '(开始)');
		assert.strictEqual(i18n.translate('zh-cn', 'curl.networkError'), '网络异常');
	});

	it('占位符：缺参数时保留原样；未知 key 返回 key 本身', () => {
		assert.strictEqual(i18n.translate('en', 'valid.type'), 'Must be of type {type}');
		assert.strictEqual(i18n.translate('en', 'no.such.key'), 'no.such.key');
	});

	it('页面代码里用到的每个文案 key 都有定义', () => {
		const files = glob.sync(path.join(pagesDir, '**/*.{vue,js}'));
		const used = new Set();
		files.forEach(file => {
			const text = fs.readFileSync(file, 'utf8');
			if (text.indexOf('i18n.js') === -1) { return; }
			for (const match of text.matchAll(/\bt\('([\w.]+)'/g)) { used.add(match[1]); }
		});
		assert(used.size >= 25, `only ${used.size} keys found in pages`);
		used.forEach(key => assert(i18n.messages['zh-cn'][key] !== undefined, `undefined key: ${key}`));
		// 反过来：定义了的文案都有地方用
		Object.keys(i18n.messages['zh-cn']).forEach(key => assert(used.has(key), `unused key: ${key}`));
	});

	it('页面代码里不再有写死的中文界面文案', () => {
		const files = glob.sync(path.join(pagesDir, '**/*.{vue,js}'))
			.filter(file => !file.endsWith('i18n-messages.js'));
		const offenders = [];
		files.forEach(file => {
			fs.readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
				// 去掉注释后，引号内或标签之间仍有中文的行
				const code = line.replace(/<!--.*?-->/g, '').replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
				if (/^\s*\*/.test(code) || /console\.(log|error|warn)/.test(code)) { return; }
				if (/['"`>][^'"`<]*[\u4e00-\u9fff]/.test(code)) {
					offenders.push(`${path.relative(pagesDir, file)}:${index + 1}`);
				}
			});
		});
		assert.deepStrictEqual(offenders, []);
	});

	it('dashboard 的 Element Plus 语言包跟随配置', () => {
		const dashboard = fs.readFileSync(path.join(pagesDir, 'dashboard/dashboard.vue'), 'utf8');
		assert(dashboard.indexOf(':locale="elementLocale"') > -1);
		const entry = fs.readFileSync(path.join(pagesDir, 'common/i18n.js'), 'utf8');
		assert(entry.indexOf('window.options.locale') > -1);
		assert(entry.indexOf('element-plus/es/locale/lang/en') > -1);
		assert(entry.indexOf('element-plus/es/locale/lang/zh-cn') > -1);
	});
});

describe('E8 占位模块是 ES 模块', function() {
	it('可以被默认导入，得到空对象', async () => {
		const blank = await import(path.resolve(__dirname, '../../app/vite/libs/blank.js'));
		assert.deepStrictEqual(blank.default, {});
	});

	it('五个扩展配置的别名都回落到它', () => {
		const text = fs.readFileSync(path.resolve(__dirname, '../../app/vite/config/vite.base.js'), 'utf8');
		assert.strictEqual((text.match(/: blankModulePath;/g) || []).length, 5);
	});
});
