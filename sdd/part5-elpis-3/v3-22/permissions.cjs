// Invoked only inside verify.cjs. Uses a loopback server, Nginx on a private socket and disposable MySQL.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { createRequire } = require('node:module');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { proxy } = require('../v3-19-verify.cjs');

const root = fs.realpathSync(process.env.TMPDIR);
const demo = path.join(root, 'demo');
assert.match(path.basename(root), /^ep22-\w+$/);
assert.equal(process.cwd(), demo);
const local = createRequire(path.join(demo, 'package.json'));
const { withDatabase } = local('./verify-database');
const { buildSignHeaders } = local('./scripts/sign-headers');
const secret = () => randomBytes(32).toString('hex');
const progress = step => console.log('CHECK ' + step);
const accounts = Object.fromEntries(['alice', 'bob', 'admin'].map(username => [username, { username, password: secret() }]));

function client(socketPath) {
  const cookies = {};
  return async (who, route, data, code, method = data ? 'POST' : 'GET') => {
    const headers = { proj_key: 'lab', ...buildSignHeaders() };
    if (cookies[who]) headers.cookie = cookies[who];
    let bytes;
    if (data instanceof FormData) {
      const body = new Response(data);
      headers['Content-Type'] = body.headers.get('content-type');
      bytes = Buffer.from(await body.arrayBuffer());
    } else if (data) bytes = Buffer.from(JSON.stringify(data));
    if (bytes) headers['Content-Length'] = bytes.length;
    const res = await new Promise((resolve, reject) => {
      const req = http.request({ socketPath, method, path: '/api/' + route, headers, signal: AbortSignal.timeout(8000) }, resolve);
      req.on('error', reject);
      req.end(bytes);
    });
    const chunks = [];
    for await (const chunk of res) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString();
    assert.ok(res.complete && !/password|file_path|HIDDEN_LEGACY/.test(text));
    for (const item of Object.values(accounts)) assert.ok(!text.includes(item.password));
    const body = JSON.parse(text);
    if (code) {
      assert.equal(body.success, false);
      assert.equal(body.code, code);
      return body.message;
    }
    assert.equal(body.success, true);
    if (route === 'auth/login') cookies[who] = res.headers['set-cookie'][0].split(';')[0];
    return body;
  };
}

async function scenario(request, db, ids, restored) {
  for (const [user, credentials] of Object.entries(accounts)) await request(user, 'auth/login', credentials);
  if (!restored) {
    progress('roles');
    for (const [route, data, method] of [
      ['proj/user?user_id=bob'], ['proj/user/list?page=1&size=4'], ['eval/report'], ['eval/ingest', {}],
      ['proj/product', {}], ['proj/user', { user_id: 'bob' }, 'DELETE']
    ]) await request('alice', route, data, 40301, method);
    const list = await request('admin', 'proj/user/list?page=1&size=4');
    assert.equal(list.data.length, 3);
    assert.equal((await request('admin', 'proj/user?user_id=bob')).data.user_id, 'bob');
    await db.query("UPDATE trial.t_user SET status=-1 WHERE user_id='alice'");
    await request('alice', 'resume/list', undefined, 50000);
    await db.query("UPDATE trial.t_user SET status=1 WHERE user_id='alice'");
    await request('alice', 'auth/login', accounts.alice);
    progress('uploads');
    for (const [user, name] of [['alice', 'a1'], ['bob', 'b1'], ['alice', 'a2']]) {
      const form = new FormData();
      form.append('file', new Blob(['synthetic-' + name], { type: 'application/pdf' }), name + '.pdf');
      form.append('userId', 'admin');
      ids[name] = (await request(user, 'proj/resume', form)).data.id;
    }
  }
  progress('lists');
  for (const prefix of ['resume', 'proj/resume']) {
    for (const [user, total, first] of [['alice', 2, ids.a1], ['bob', 1, ids.b1], ['admin', 0]]) {
      const rows = await request(user, prefix + '/list?userId=alice&page=1&size=1');
      assert.equal(rows.metadata.total, total);
      assert.equal(rows.data.length, Math.min(total, 1));
      if (total) {
        assert.ok((user === 'alice' ? [ids.a1, ids.a2] : [ids.b1]).includes(rows.data[0].id));
        assert.equal((await request(user, prefix + '?id=' + first)).data.id, first);
      }
    }
    const filtered = await request('alice', prefix + '/list?fileName=b1&status=uploaded');
    assert.deepEqual([filtered.data, filtered.metadata.total], [[], 0]);
  }
  progress('denials');
  for (const [who, id] of [['bob', ids.a1], ['admin', ids.a1], ['alice', ids.legacy]]) {
    for (const [route, data, code, method] of [
      ['resume?id=' + id, undefined, 404], ['proj/resume?id=' + id, undefined, 404],
      ['resume/' + id + '/analyze', undefined, 400], ['resume/' + id + '/analyze', { userId: 'alice' }, 400],
      ['resume/' + id + '/match/recompute', { userId: 'alice' }, 400],
      ['proj/resume', { id, userId: 'alice' }, 400, 'DELETE']
    ]) assert.equal(await request(who, route, data, code, method), '简历不可用');
  }
  assert.equal((await request('alice', 'resume/' + ids.a1 + '/analyze')).data.status, 'uploaded');
  assert.match(await request('alice', 'resume/' + ids.a1 + '/match/recompute', {}, 400), /暂无可重算/);
  if (restored) {
    await request('bob', 'proj/resume', { id: ids.b1 }, undefined, 'DELETE');
    assert.equal((await request('bob', 'resume/list')).metadata.total, 0);
    assert.ok(!fs.existsSync('data/resumes/.owners/' + ids.b1 + '.json'));
    assert.ok(!fs.existsSync('data/resumes/' + ids.b1));
  }
}

function manifest(dir) {
  return fs.readdirSync(dir, { recursive: true }).sort().flatMap(name => {
    const file = path.join(dir, name);
    return fs.statSync(file).isFile() ? [[name, createHash('sha256').update(fs.readFileSync(file)).digest('hex')]] : [];
  });
}

async function verify(dbRoot, socketPath, db) {
  progress('database');
  const [[info]] = await db.query('SELECT @@datadir AS dir, @@skip_networking AS isolated, VERSION() AS version');
  assert.equal(fs.realpathSync(info.dir), path.join(dbRoot, 'data'));
  assert.equal(Number(info.isolated), 1);
  const ids = { legacy: randomUUID() };
  const rows = async name => (await db.query('SELECT * FROM ' + name + '.t_resume ORDER BY id'))[0];
  process.chdir(demo);
  process.env._ENV = 'beta';
  fs.writeFileSync('config/config.beta.js', 'module.exports = {};');
  const config = local('./config/config.default');
  config.ai = { access: config.ai.access, llm: { default: 'offline', models: { offline: { use: class {
    async chat() { throw Error('unexpected model call'); }
  } } } } };
  const beta = local('./config/config.beta');
  const state = path.join(demo, 'data/resumes');
  const backup = path.join(root, 'backup');
  const original = path.join(root, 'original');
  const start = async (name, restored) => {
    const password = secret();
    await db.query("CREATE USER ?@'localhost' IDENTIFIED BY ?", [name, password]);
    await db.query("GRANT SELECT ON " + name + ".* TO ?@'localhost'", [name]);
    await db.query("GRANT INSERT, UPDATE, DELETE ON " + name + ".t_resume TO ?@'localhost'", [name]);
    Object.assign(beta, { demoAdminIds: ['admin'], jwtSecreKey: secret(), db: {
      client: 'mysql2', connection: { socketPath, user: name, password, database: name }, pool: { min: 0, max: 3 }
    } });
    delete require.cache[local.resolve('./server')];
    const app = await local('./server');
    let front;
    try {
      const { address, port } = app.getHttpServer().address();
      assert.equal(address, '127.0.0.1');
      front = await proxy(demo, port);
      await scenario(client(front.socketPath), db, ids, restored);
    } finally {
      try { await front?.stop(); } finally { await app.close(); }
    }
    const [sessions] = await db.execute('SELECT ID FROM information_schema.PROCESSLIST WHERE USER=?', [name]);
    assert.equal(sessions.length, 0);
  };
  await db.query('CREATE DATABASE trial');
  await db.query('CREATE TABLE trial.t_user (user_id VARCHAR(16) PRIMARY KEY, username VARCHAR(16), password VARCHAR(64), nickname VARCHAR(16), status INT, sex INT, `desc` TEXT, create_time DATETIME)');
  await db.query('CREATE TABLE trial.t_resume (id VARCHAR(40) PRIMARY KEY, file_name TEXT, file_path TEXT, uploaded_at DATETIME, status VARCHAR(20), parsed LONGTEXT, cand_name TEXT, top_degree TEXT, last_company TEXT, skill_count INT)');
  for (const [name, user] of Object.entries(accounts)) {
    await db.execute('INSERT INTO trial.t_user VALUES (?,?,?,?,1,1,?,NOW())', [name, name, user.password, name, 'sample']);
  }
  await db.execute('INSERT INTO trial.t_resume (id,file_name,status,uploaded_at) VALUES (?,?,?,NOW())',
    [ids.legacy, 'HIDDEN_LEGACY', 'uploaded']);
  await start('trial', false);
  progress('snapshot');
  const before = await rows('trial');
  assert.equal(before.length, 4);
  assert.ok(before.every(row => row.status === 'uploaded' && row.parsed === null));
  const files = manifest(state);
  assert.equal(files.length, 6);
  fs.cpSync(state, backup, { recursive: true });
  assert.deepEqual(manifest(backup), files);
  fs.renameSync(state, original);
  const saved = path.join(root, 'rows.json');
  fs.writeFileSync(saved, JSON.stringify(before), { mode: 0o600 });
  const started = Date.now();
  await db.query('CREATE DATABASE restored');
  await db.query('CREATE TABLE restored.t_user LIKE trial.t_user');
  await db.query('INSERT INTO restored.t_user SELECT * FROM trial.t_user');
  await db.query('CREATE TABLE restored.t_resume LIKE trial.t_resume');
  for (const row of JSON.parse(fs.readFileSync(saved))) {
    row.uploaded_at = new Date(row.uploaded_at);
    await db.query('INSERT INTO restored.t_resume SET ?', row);
  }
  fs.cpSync(backup, state, { recursive: true });
  assert.deepEqual(await rows('restored'), before);
  assert.deepEqual(manifest(state), files);
  const restoreMs = Date.now() - started;
  progress('restore');
  await start('restored', true);
  assert.deepEqual(await rows('restored'), before.filter(row => row.id !== ids.b1));
  assert.deepEqual(await rows('trial'), before);
  assert.deepEqual(manifest(original), files);
  assert.deepEqual(manifest(backup), files);
  assert.deepEqual(manifest(state), files.filter(([name]) => !name.includes(ids.b1)));
  fs.writeFileSync(path.join(root, 'results.json'), JSON.stringify({
    mysql: info.version, accounts: 3, uploads: 3, legacyHidden: 1, objectDenials: 36, restoredRows: 4,
    restoredFiles: files.length, restoreMs, afterAuthorizedDeletion: 3, originalUnchanged: true, openSessions: 0
  }));
}

withDatabase(verify).catch(error => {
  const line = error.stack?.match(/permissions\.cjs:(\d+):/);
  console.error('CHECK failure-' + (line?.[1] || 'unknown') + ' ' + (error.code || 'FAILED'));
  process.exitCode = 1;
});
