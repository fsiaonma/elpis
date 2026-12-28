// 仅供开发者核对已经审核的本地归档。以文件内容为准，消费端另查实际安装锁。
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const pkg = require('../../package.json');

function candidateArchive(input) {
	if (typeof input !== 'string' || !input.endsWith('.tgz') || /^[a-z]+:\/\//i.test(input) ||
		!fs.lstatSync(input, { throwIfNoEntry: false })?.isFile()) {
		throw new Error('Expected a regular local-candidate.tgz');
	}
	const file = fs.realpathSync(input);
	const manifest = JSON.parse(execFileSync('tar', ['-xOf', file, 'package/package.json'], {
		encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000
	}));
	if (manifest.name !== pkg.name || manifest.version !== pkg.version) {
		throw new Error('Expected ' + pkg.name + '@' + pkg.version);
	}
	const integrity = 'sha512-' + createHash('sha512').update(fs.readFileSync(file)).digest('base64');
	return { file, version: manifest.version, integrity };
}

// 显式指定时失败即停，只有原来的无归档用法才从工作区打包。
function takeArchive(args) {
	if (args[0] !== '--archive') return;
	args.shift();
	try { return candidateArchive(args.shift()); }
	catch (error) {
		console.error('--archive <local-candidate.tgz>', error.message);
		process.exitCode = 2;
	}
}

module.exports = { candidateArchive, takeArchive };
