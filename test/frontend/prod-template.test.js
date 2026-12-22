const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

describe('Vite 多入口的生产模板', () => {
	it('共享 CSS 被提取后保留样式，模板不引用已移除的占位脚本', function() {
		this.timeout(15000);
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-css-'));
		try {
			const pages = path.join(dir, 'app/pages');
			fs.mkdirSync(pages, { recursive: true });
			fs.writeFileSync(path.join(pages, 'shared.css'), '.shared { color: green }');
			const input = {};
			for (const name of ['entry.a', 'entry.b']) {
				input[name] = path.join(pages, name + '.js');
				fs.writeFileSync(input[name], `import './shared.css'; document.title = '${name}';`);
			}
			execFileSync(process.execPath, ['-e', `
				const { build } = require(${JSON.stringify(require.resolve('vite'))});
				const plugin = require(${JSON.stringify(require.resolve('../../app/vite/plugins/elpis-tpl-plugin'))});
				const config = require(${JSON.stringify(require.resolve('../../app/vite/config/vite.prod'))});
				config.build.rollupOptions.input = ${JSON.stringify(input)};
				build({ ...config, plugins: [plugin()], configFile: false, logLevel: 'error' });
			`], { cwd: dir });
			for (const name of Object.keys(input)) {
				const html = fs.readFileSync(path.join(dir, 'app/public/dist', name + '.tpl'), 'utf8');
				assert.match(html, /href="\/dist\/prod\/css\/[^"]+\.css"/);
				assert.ok(html.includes('/dist/prod/js/' + name + '-'));
				for (const [, asset] of html.matchAll(/(?:src|href)="(\/dist\/prod\/[^"]+)"/g)) {
					assert.ok(fs.existsSync(path.join(dir, 'app/public', asset)), asset);
				}
			}
		} finally {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});
});
