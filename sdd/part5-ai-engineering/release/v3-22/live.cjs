// Explicit disposable test socket only. The caller must check the guest and images first.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { randomBytes } = require('node:crypto');
const { run } = require('../../../../scripts/field/prepare');

async function control() {
  const root = fs.realpathSync(process.env.TMPDIR);
  assert.match(path.basename(root), /^ep21-\w+$/);
  assert.equal(process.cwd(), path.join(root, 'sandbox'));
  const local = createRequire(path.resolve('package.json'));
  Object.assign(process.env, { _ENV: 'beta', PORT: '0', SANDBOX_SERVICE_TOKEN: randomBytes(32).toString('hex') });
  const app = await local('./server').start();
  try {
    const { port, address } = app.getHttpServer().address();
    assert.equal(address, '127.0.0.1');
    const { SANDBOX_SOCKET, ...env } = process.env;
    const demo = path.join(root, 'demo');
    const options = { ...env, RESUME_SANDBOX_ENABLED: '1', RESUME_SANDBOX_PORT: String(port) };
    await run(demo, options, 'adapter', process.execPath, ['--test', '--test-concurrency=1',
      'scripts/test-sandbox-adapter.js', 'scripts/test-sandbox-graph.js']);
    await run(demo, options, 'beta', process.execPath, [require.resolve('../v3-21/demo.cjs')]);
  } finally { await app.close(); }
}

async function joined(root, env) {
  const socket = fs.realpathSync(process.argv[4]);
  assert.ok(fs.lstatSync(socket).isSocket());
  assert.ok(socket.startsWith('/private/tmp/') && socket.endsWith('/sbx/sock/api.sock'));
  const sandbox = path.join(root, 'sandbox');
  const options = { ...env, ELPIS_TEST_INTEGRATION: '1', SANDBOX_SOCKET: socket,
    ELPIS_TEST_CORPUS: path.join(root, 'demo/mcp-servers/resume-parser-py/tests') };
  const counts = {};
  try {
    await run(sandbox, options, 'integration', process.execPath, ['--test', 'test/integration.js']);
    await run(sandbox, options, 'live', process.execPath, [__filename, '--control']);
    for (const [file, passed] of [['sandbox-integration', 1], ['demo-adapter', 4]]) {
      const body = fs.readFileSync(path.join(root, file + '.log'), 'utf8');
      assert.ok(body.includes('# pass ' + passed + '\n') && body.includes('# skipped 0'));
      counts[file] = passed;
    }
    console.log(JSON.stringify({ node: process.version, counts, demo: JSON.parse(fs.readFileSync(path.join(root, 'demo.json'))) }));
  } catch (error) {
    for (const file of ['sandbox-integration', 'sandbox-live', 'demo-adapter', 'demo-beta']) {
      const log = path.join(root, file + '.log');
      if (fs.existsSync(log)) console.error(file, fs.readFileSync(log, 'utf8').split('\n')
        .filter(line => /^(CHECK [a-z0-9-]+( [A-Z_0-9]+)?|not ok [0-9]+ - [A-Za-z0-9/: –,.]+)$/.test(line)).slice(-3));
    }
    throw error;
  }
}

const job = process.argv[2] === '--control' ? control()
  : require('../v3-21/verify.cjs').main(process.argv.slice(2, 4), joined);
job.catch(error => { console.error(error.message); process.exitCode = 1; });
