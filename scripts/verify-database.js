// 单独实机复验。只连接本进程创建的临时 MySQL，普通测试不启动数据库。
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { DatabaseProvider, jobStart, serverStart } = require('@fsiaonma/elpis');
const fromElpis = createRequire(require.resolve('@fsiaonma/elpis'));
const mysql = fromElpis('mysql2/promise');

async function exercise(root, socketPath, admin) {
	const [[server]] = await admin.query('SELECT VERSION() AS version, @@datadir AS dir, @@skip_networking AS isolated');
	assert.equal(fs.realpathSync(server.dir), path.join(root, 'data'));
	assert.equal(Number(server.isolated), 1);
	const password = randomBytes(24).toString('hex');
	await admin.query('CREATE DATABASE trial');
	await admin.query("CREATE USER 'trial'@'localhost' IDENTIFIED BY ?", [password]);
	await admin.query("GRANT SELECT, UPDATE ON trial.* TO 'trial'@'localhost'");
	await admin.query('CREATE TABLE trial.stock (tenant VARCHAR(16), sku VARCHAR(50), available INT, PRIMARY KEY (tenant, sku)) ENGINE=InnoDB');
	const sku = "Kid's 货品";
	await admin.execute('INSERT INTO trial.stock VALUES (?, ?, ?), (?, ?, ?)', ['north', sku, 7, 'south', sku, 7]);

	const db = { client: 'mysql2', connection: { socketPath, user: 'trial', password, database: 'trial' },
		pool: { min: 0, max: 1 }, acquireConnectionTimeout: 3000 };
	fs.mkdirSync('config');
	fs.writeFileSync('config/config.default.js', 'module.exports = ' + JSON.stringify({ db }), { mode: 0o600 });
	fs.writeFileSync('config/config.local.js', 'module.exports = {};');
	fs.mkdirSync('dist/jobs', { recursive: true });
	fs.writeFileSync('dist/jobs/reserve.job.js',
		"module.exports = { name: 'reserve', run: ctx => ctx.input(ctx.get) };");

	const read = async () => {
		const [rows] = await admin.query('SELECT tenant, available FROM trial.stock ORDER BY tenant');
		return rows.map(row => [row.tenant, row.available]);
	};
	const sessions = async () => {
		const [rows] = await admin.query("SELECT ID FROM information_schema.PROCESSLIST WHERE USER = 'trial'");
		return rows.length;
	};
	const closed = async () => {
		for (let n = 0; n < 40; n++) {
			if (await sessions() === 0) return;
			await delay(50);
		}
		assert.fail('数据库连接未释放');
	};
	const bootstrap = { aiRuntime: false };
	const reserve = fail => jobStart('reserve', { bootstrap, input: get => {
		const connection = get(DatabaseProvider).db;
		return connection.transaction(async trx => {
			// 租户和可返回的列由业务端固定，两个租户有同名商品。
			const where = { tenant: 'north', sku };
			const row = await trx('stock').select('sku', 'available').where(where).forUpdate().first();
			assert.equal(row.sku, sku);
			assert.equal(await sessions(), 1);
			assert.equal(await trx('stock').where(where).update({ available: row.available - 1 }), 1);
			if (fail) throw new Error('expected rollback');
			return row.available - 1;
		});
	} });
	assert.equal(await reserve(false), 6);
	const expected = [['north', 6], ['south', 7]];
	assert.deepEqual(await read(), expected);
	await closed();
	await assert.rejects(reserve(true), /expected rollback/);
	assert.deepEqual(await read(), expected);
	await closed();

	const app = await serverStart(bootstrap);
	try {
		const connection = app.get(DatabaseProvider).db;
		const rows = await connection('stock').where('tenant', 'north').select('sku', 'available');
		assert.equal(rows.length, 1);
		assert.equal(await sessions(), 1);
		assert.deepEqual({ ...rows[0] }, { sku, available: 6 });
		await assert.rejects(connection.raw('CREATE TABLE forbidden (id INT)'), { code: 'ER_TABLEACCESS_DENIED_ERROR' });
	} finally {
		await app.close();
	}
	await closed();
	console.log(JSON.stringify({ mysql: server.version, knex: fromElpis('knex/package.json').version,
		driver: fromElpis('mysql2/package.json').version, committed: true, rollback: true, rows: expected,
		ddlDenied: true, sessionsAfterClose: 0 }));
}

async function withDatabase(exercise) {
	const cwd = process.cwd();
	const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'epdb-')));
	const socketPath = path.join(root, 'mysql.sock');
	const flags = ['--no-defaults', '--datadir=' + path.join(root, 'data'), '--skip-networking', '--mysqlx=OFF',
		'--socket=' + socketPath, '--pid-file=' + path.join(root, 'mysql.pid'), '--secure-file-priv=NULL',
		'--local-infile=OFF', '--skip-log-bin', '--tmpdir=' + root];
	const options = { cwd: root, env: { PATH: process.env.PATH, HOME: root, TMPDIR: root }, stdio: 'inherit' };
	let child, stopped, admin;
	try {
		process.chdir(root);
		Object.assign(process.env, { _ENV: 'local', PORT: '0', IP: '127.0.0.1' });
		// 临时初始密码仅写入私有目录。启动时为本轮独立设置随机管理密码。
		execFileSync('mysqld', [...flags, '--initialize', '--log-error=' + path.join(root, 'init.log')],
			{ ...options, timeout: 60000 });
		const password = randomBytes(24).toString('hex');
		const init = path.join(root, 'account.sql');
		fs.writeFileSync(init, "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + password + "';\n", { mode: 0o600 });
		child = spawn('mysqld', [...flags, '--init-file=' + init], options);
		stopped = new Promise(resolve => child.once('close', resolve));
		for (let i = 0; i < 200 && child.exitCode === null; i++) {
			try {
				admin = await mysql.createConnection({ socketPath, user: 'root', password, connectTimeout: 2000 });
				break;
			} catch (error) {
				if (!['ENOENT', 'ECONNREFUSED'].includes(error.code)) throw error;
				await delay(100);
			}
		}
		assert.ok(admin, '临时 MySQL 启动失败');
		await exercise(root, socketPath, admin);
	} finally {
		process.chdir(cwd);
		admin?.destroy();
		if (child) {
			child.kill('SIGTERM');
			const timer = setTimeout(() => child.kill('SIGKILL'), 15000);
			const status = await stopped;
			clearTimeout(timer);
			if (status !== 0) process.exitCode = 1;
		}
		fs.rmSync(root, { recursive: true, force: true });
	}
}

module.exports = { withDatabase };

if (require.main === module) withDatabase(exercise).catch(error => {
	console.error(error.code || error.message);
	process.exitCode = 1;
});
