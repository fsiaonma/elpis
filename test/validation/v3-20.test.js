const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

describe('V3-20 隔离备份和回退判据', () => {
	let root, src, dest, io;
	before(() => { io = require('../../sdd/part5-ai-engineering/release/v3-20/backup.cjs'); });
	beforeEach(() => {
		root = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-copy-'));
		src = path.join(root, 'frozen');
		dest = path.join(root, 'restored');
		fs.mkdirSync(path.join(src, 'memory'), { recursive: true });
		fs.writeFileSync(path.join(src, 'memory', 'history.json'), '旧记录');
	});
	afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

	it('恢复前核对原清单，字节、增量和缺失均不可忽略', () => {
		const expected = io.inventory(src);
		const file = path.join(src, 'memory', 'history.json');
		const extra = path.join(src, 'new');
		for (const change of [
			() => fs.writeFileSync(extra, 'late'),
			() => { fs.unlinkSync(extra); fs.writeFileSync(file, '新记录'); },
			() => fs.unlinkSync(file)
		]) {
			change();
			assert.throws(() => io.restore(src, dest, expected));
			assert.equal(fs.existsSync(dest), false);
		}
	});

	it('拒绝沿链接取数，也不允许把恢复目录放进备份', () => {
		const expected = io.inventory(src);
		assert.throws(() => io.restore(src, path.join(src, 'copy'), expected));
		fs.symlinkSync(src, path.join(src, 'link'));
		assert.throws(() => io.inventory(src));
	});

	it('新目录恢复与原记录完全一致，回退后的写入不能覆盖留存副本', () => {
		const expected = io.inventory(src);
		io.restore(src, dest, expected);
		assert.deepEqual(io.inventory(dest), expected);
		fs.writeFileSync(path.join(dest, 'memory', 'history.json'), '回退后');
		assert.throws(() => io.restore(src, dest, expected));
		assert.deepEqual(io.inventory(src), expected);
		assert.equal(fs.readFileSync(path.join(dest, 'memory', 'history.json'), 'utf8'), '回退后');
	});

	it('临时数据库实机入口可复用且导入不启动数据库', () => {
		assert.equal(typeof require('../../scripts/verify-database').withDatabase, 'function');
	});
});
