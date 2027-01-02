const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { archive: publish } = require('../../sdd/part5-ai-engineering/release/v3-1-1.json');
const { read } = require('../compat/projects');

const { parseGuide: parse, entry } = require('../../examples/starter/guide.cjs');

function parseGuide(markdown) {
	return parse(markdown, publish);
}

function writeApp(dir, { files, scripts }, missingPage) {
	for (const [name, code] of files) {
		if (missingPage && name === entry) continue;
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
