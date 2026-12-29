const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { publish } = require('../../sdd/part5-elpis-3/v3-23-npm-results.json');
const { read } = require('../compat/projects');

const entry = 'app/pages/project-list/entry.project-list.js';

function parseGuide(markdown) {
	const source = markdown.replace(/\r\n/g, '\n');
	const blocks = [...source.matchAll(/^```(\w+)\n([\s\S]*?)^```$/gm)];
	const shell = blocks.filter(([, lang]) => lang === 'bash').map(([, , code]) => code.trim());
	// 核对教程实际命令。目录切换由 cwd 实现，其他命令逐条传 argv，不执行 Markdown shell。
	assert.deepEqual(shell, [
		[
			'mkdir my-app && cd my-app',
			'npm init -y',
			`npm install --save-exact ${publish.name}@${publish.version}`,
			'npm install -D typescript@6 @types/node@22 @types/express@5 nodemon',
			'mkdir -p app/modules/hello app/pages/project-list config',
			'touch config/config.default.js config/config.local.js config/config.prod.js',
		].join('\n'),
		'npm run build:dev', 'npm run dev',
	], '快速开始命令变更，请重新核对安装和启动流程');

	const files = new Map();
	for (const block of blocks) {
		const [, lang, code] = block;
		if (lang === 'text' || lang === 'bash') continue;
		const label = source.slice(0, block.index).trimEnd().split('\n').at(-1);
		const name = label.match(/`([\w./-]+\.(?:js|ts|vue|json))`/)?.[1];
		assert.ok(name && !files.has(name), '缺失或重复的文件名 ' + label);
		files.set(name, code);
	}
	assert.deepEqual([...files.keys()].sort(), [
		'server.js', 'build.js', 'tsconfig.json', 'package.json', entry,
		'app/pages/project-list/project-list.vue', 'app/modules/hello/hello.module.ts',
		'app/modules/hello/hello.controller.ts',
	].sort(), '快速开始文件清单变更');
	const { scripts } = JSON.parse(files.get('package.json'));
	files.delete('package.json');
	for (const name of ['build:modules', 'dev', 'build:dev', 'build:prod', 'prod']) {
		assert.ok(scripts[name], '缺少脚本 ' + name);
	}
	return { files, scripts, setup: shell[0].split('\n').slice(1), dev: shell.slice(1) };
}

function writeApp(dir, { files, scripts }, missingPage) {
	for (const [name, code] of files) {
		if (name === entry) continue; // DX-23 negative control on PR #3
		fs.writeFileSync(path.join(dir, name), code, { flag: 'wx' });
	}
	const file = path.join(dir, 'package.json');
	fs.writeFileSync(file, JSON.stringify({ ...read(file), scripts }, null, 2) + '\n');
}

function checkPackage(dir) {
	const { name, version, tarball, integrity } = publish;
	const key = 'node_modules/' + name;
	const installed = path.join(dir, key);
	assert.equal(fs.realpathSync(installed), installed, 'Elpis 安装目录不能是本地链接');
	const pkg = read(path.join(installed, 'package.json'));
	const locked = read(path.join(dir, 'package-lock.json')).packages[key];
	assert.equal(read(path.join(dir, 'package.json')).dependencies[name], version);
	assert.equal(pkg.name, name);
	assert.equal(pkg.version, version);
	assert.ok(locked && !locked.link, '缺少独立安装的锁记录');
	assert.equal(locked.version, version);
	assert.equal(locked.resolved, tarball);
	assert.equal(locked.integrity, integrity);
}

module.exports = { parseGuide, writeApp, checkPackage };
