// 由 migrate.cjs 放入已安装的临时应用。只载入实际 Auth / User 编译产物。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes, createHash } = require('node:crypto');
const { withDatabase } = require('./verify-database');
const signed = require('./_signed');
const { serverStart } = require('@fsiaonma/elpis');
const { TraceService } = require('@fsiaonma/elpis/nest');

async function dataDrill(admin) {
	const digest = bytes => createHash('sha256').update(bytes).digest('hex');
	await admin.query('CREATE TABLE trial.stock (tenant VARCHAR(12) PRIMARY KEY, available INT) ENGINE=InnoDB');
	await admin.execute('INSERT INTO trial.stock VALUES (?, ?), (?, ?)', ['north', 7, 'south', 7]);
	const rows = async name => (await admin.query('SELECT tenant, available FROM trial.?? ORDER BY tenant', [name]))[0];
	async function freeze(name) {
		const bytes = JSON.stringify(await rows('stock'));
		fs.writeFileSync(name, bytes, { flag: 'wx', mode: 0o600 });
		return digest(bytes);
	}
	const before = await freeze('before');
	await admin.beginTransaction();
	await admin.query("UPDATE trial.stock SET available = available - 1 WHERE tenant = 'north'");
	await admin.commit();
	const after = await freeze('after');
	assert.notEqual(before, after);
	for (const [name, hash, expected] of [['before', before, [7, 7]], ['after', after, [6, 7]]]) {
		const bytes = fs.readFileSync(name);
		assert.equal(digest(bytes), hash);
		await admin.query('CREATE TABLE trial.?? LIKE trial.stock', [name]);
		for (const row of JSON.parse(bytes)) {
			await admin.query('INSERT INTO trial.?? VALUES (?, ?)', [name, row.tenant, row.available]);
		}
		const result = await rows(name);
		assert.deepEqual(result.map(row => row.available), expected);
		assert.equal(digest(JSON.stringify(result)), hash);
	}
	assert.equal(digest(JSON.stringify(await rows('stock'))), after);
	return { before, after };
}

async function exercise(root, socketPath, admin) {
	const [[server]] = await admin.query('SELECT VERSION() AS version, @@datadir AS dir, @@skip_networking AS isolated');
	assert.equal(fs.realpathSync(server.dir), path.join(root, 'data'));
	assert.equal(Number(server.isolated), 1);
	const secret = () => randomBytes(24).toString('hex');
	const password = secret();
	await admin.query('CREATE DATABASE trial');
	await admin.query("CREATE USER 'trial'@'localhost' IDENTIFIED BY ?", [password]);
	await admin.query("GRANT SELECT ON trial.* TO 'trial'@'localhost'");
	await admin.query('CREATE TABLE trial.t_user (user_id VARCHAR(16), username VARCHAR(16), password VARCHAR(64), nickname VARCHAR(16), status INT)');
	const accounts = {};
	for (const name of ['alpha', 'beta', 'denied', 'inactive']) {
		accounts[name] = { username: name, password: secret() };
		await admin.execute('INSERT INTO trial.t_user VALUES (?, ?, ?, ?, ?)',
			['id-' + name, name, accounts[name].password, name, name === 'inactive' ? -1 : 1]);
	}
	const report = { mysql: server.version, stock: await dataDrill(admin) };
	process.env._ENV = 'production';
	fs.symlinkSync(path.join(__dirname, 'node_modules'), 'node_modules', 'dir');
	for (const name of ['auth', 'user']) {
		const dir = 'dist/modules/' + name;
		fs.cpSync(path.join(__dirname, dir), dir, { recursive: true });
	}
	fs.mkdirSync('dist/agents');
	fs.writeFileSync('dist/agents/echo.agent.js', "module.exports = {name:'echo',prompt:'echo',tools:[],skills:[]};");
	fs.mkdirSync('config');
	for (const file of ['config.default.js', 'config.prod.js']) fs.writeFileSync('config/' + file, 'module.exports = {};');
	let version = 1;
	const histories = [];
	class Model {
		async chat(messages) {
			histories.push(messages.filter(m => m.role === 'user').map(m => m.content));
			return { role: 'assistant', content: 'private-answer' };
		}
	}
	function access(req) {
		const id = req.userId;
		if (!['id-alpha', 'id-beta', 'id-denied'].includes(id)) return null;
		const tenant = id === 'id-beta' ? 'south' : 'north';
		return {
			scope: JSON.stringify([tenant, id, version]),
			authorize: action => id !== 'id-denied' && (action.type === 'trace' ||
				(action.type === 'run' && action.agent === 'echo')),
			present: () => 'visible-' + tenant
		};
	}
	Object.assign(require(path.resolve('config/config.default.js')), {
		jwtSecreKey: secret(),
		db: { client: 'mysql2', connection: { socketPath, user: 'trial', password, database: 'trial' }, pool: { min: 0, max: 2 } },
		ai: { access, llm: { default: 'local', models: { local: { use: Model } } } }
	});
	const app = await serverStart();
	try {
		const { address, port } = app.getHttpServer().address();
		assert.equal(address, '127.0.0.1');
		const traces = app.get(TraceService);
		const cookies = {};
		const login = '/auth/login';
		const run = '/ai/agent/run';
		async function call(route, who, data, code, sign = true) {
			const res = await fetch('http://127.0.0.1:' + port + '/api' + route, {
				method: data ? 'POST' : 'GET', redirect: 'manual', signal: AbortSignal.timeout(5000),
				headers: { 'Content-Type': 'application/json', ...(sign ? signed() : {}),
					...(cookies[who] ? { cookie: cookies[who] } : {}) },
				body: JSON.stringify(data)
			});
			const text = await res.text();
			assert.ok(!/private-|forged|password|token|id-alpha|id-beta/.test(text));
			let body;
			if (route.endsWith('/stream')) {
				assert.match(res.headers.get('content-type'), /^text\/event-stream/);
				const parts = text.trim().split('\n\n').map(block => block.split('\n'));
				assert.deepEqual(parts.map(([event]) => event.slice(7)), ['step', 'delta', 'step', 'done']);
				body = JSON.parse(parts.at(-1)[1].slice(6));
				assert.equal(JSON.parse(parts[1][1].slice(6)).content, body.data.output);
			} else body = JSON.parse(text);
			if (code) {
				assert.equal(body.success, false, route);
				assert.equal(body.code, code, route);
				return;
			}
			assert.equal(body.success, true, route);
			if (route === login) {
				const cookie = res.headers.get('set-cookie');
				assert.ok(cookie?.startsWith('token=') && /; HttpOnly/i.test(cookie));
				assert.deepEqual(Object.keys(body.data), ['nickname']);
				assert.equal(body.data.nickname, who);
				cookies[who] = cookie.split(';')[0];
			} else {
				assert.match(res.headers.get('cache-control'), /no-store/);
				if (data) {
					assert.equal(body.data.output, 'visible-' + (who === 'beta' ? 'south' : 'north'));
					assert.equal(body.data.threadId, data.threadId);
					assert.deepEqual(await traces.flush(body.data.runId), { execution: 'completed', persistence: 'saved' });
				}
			}
			return body.data;
		}
		const input = text => ({ agent: 'echo', input: text, threadId: 'shared', userId: 'forged', scope: 'forged' });
		await call(run, null, input('none'), 50000);
		await call(login, 'inactive', accounts.inactive, 50000);
		for (const user of ['alpha', 'beta', 'denied']) await call(login, user, accounts[user]);
		await call(run, 'alpha', input('unsigned'), 445, false);
		await call(run, 'denied', input('denied'), 40301);
		assert.equal(histories.length, 0);
		const { runId } = await call(run, 'alpha', input('one'));
		await call(run + '/stream', 'beta', input('other'));
		await call(run + '/stream', 'alpha', input('again'));
		const trace = '/ai/trace/' + runId;
		assert.equal((await call(trace, 'alpha')).runId, runId);
		for (const user of ['beta', 'denied']) await call(trace, user, undefined, 40401);
		version++;
		await call(trace, 'alpha', undefined, 40401);
		await call(run, 'alpha', input('new'));
		assert.deepEqual(histories, [['one'], ['other'], ['one', 'again'], ['new']]);
		report.logins = Object.keys(cookies).length;
		report.isolatedHistories = histories.length;
		report.deniedTraces = 3;
	} finally { await app.close(); }
	const [sessions] = await admin.query("SELECT ID FROM information_schema.PROCESSLIST WHERE USER = 'trial'");
	assert.equal(sessions.length, 0);
	report.sessionsAfterClose = sessions.length;
	fs.writeFileSync(path.join(__dirname, 'auth-result.json'), JSON.stringify(report));
}

withDatabase(exercise).catch(error => {
	console.error(error.code || error.name, error.stack?.split('\n').filter(line => line.includes('auth.cjs:')));
	process.exitCode = 1;
});
