// 仅在离线演练目录中校验已停写的应用和数据快照，拒绝链接及已有目标。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const hash = data => createHash('sha256').update(data).digest('hex');

function inventory(dir) {
	const list = [];
	function walk(relative) {
		const file = path.join(dir, relative);
		const stat = fs.lstatSync(file);
		if (stat.isDirectory()) {
			list.push([relative, 'directory']);
			for (const child of fs.readdirSync(file).sort()) walk(path.join(relative, child));
		} else {
			assert.ok(stat.isFile(), 'Expected regular file');
			list.push([relative, stat.size, hash(fs.readFileSync(file))]);
		}
	}
	walk('');
	return list;
}

function restore(src, dest, expected) {
	const base = fs.realpathSync(src);
	assert.ok(fs.lstatSync(src).isDirectory());
	const target = path.join(fs.realpathSync(path.dirname(dest)), path.basename(dest));
	assert.ok(target !== base && !target.startsWith(base + path.sep));
	assert.deepEqual(inventory(src), expected);
	fs.mkdirSync(target, { mode: 0o700 });
	// 预留根目录后逐项创建，避免不同 Node 版本对既有根目录的 cp 行为差异。
	for (const [relative, type] of expected) {
		if (!relative) continue;
		const output = path.join(target, relative);
		if (type === 'directory') fs.mkdirSync(output, { mode: 0o700 });
		else fs.copyFileSync(path.join(base, relative), output, fs.constants.COPYFILE_EXCL);
	}
	assert.deepEqual(inventory(target), expected);
}

module.exports = { hash, inventory, restore };
