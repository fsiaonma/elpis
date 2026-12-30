// Inspect the first request only. No account, real model, tool output or saved prompt.
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-skill-'));
const cwd = path.join(home, 'project');
const pkg = path.resolve(process.argv[2] || path.join(__dirname, '../../..'));
const names = ['elpis-dev', 'elpis-observe', 'elpis-security', 'elpis-eval'];
const bodies = names.map(name => fs.readFileSync(path.join(pkg, 'skills', name, 'SKILL.md'), 'utf8')
  .replace(/^---\n[\s\S]*?\n---\n/, '').trim());
const requests = [];
const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/responses') return res.writeHead(404).end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const data = Buffer.concat(chunks).toString();
  requests.push({
    paths: names.filter(name => data.includes(name + '/SKILL.md')),
    loaded: names.filter((_,i) => data.includes(JSON.stringify(bodies[i]).slice(1, -1)))
  });
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  const type = 'response.completed';
  const event = { type, response: { id: 'local_probe', status: 'completed', output: [] } };
  res.end('event: ' + type + '\ndata: ' + JSON.stringify(event) + '\n\n');
});

async function probe(input, expected) {
  const args = ['exec', '--skip-git-repo-check', '--ephemeral', '--no-read-memories', '--no-subagents', input];
  const child = spawn(process.env.CODEX_BIN || 'codex', args, {
    cwd, env: { PATH: process.env.PATH, HOME: home, CODEX_HOME: home, TMPDIR: home },
    stdio: 'ignore', timeout: 15000
  });
  const [code] = await once(child, 'close');
  assert.equal(code, 0);
  assert.deepEqual(requests.splice(0), [expected]);
  console.log(expected);
}

async function run() {
  fs.mkdirSync(cwd);
  execFileSync(process.execPath, [path.join(pkg, 'starter/skills.cjs'), '--write'], {cwd});
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  fs.writeFileSync(path.join(home, 'config.toml'), [
    'model_provider="probe"', 'model="gpt-5.4"', '[model_providers.probe]', 'name="probe"',
    'base_url="http://127.0.0.1:' + server.address().port + '/v1"', 'wire_api="responses"',
    'request_max_retries=0', 'stream_max_retries=0'
  ].join('\n'));
  const input = fs.readFileSync(path.join(__dirname, 'spec.md'), 'utf8').split('| A · 新建传统应用 | ')[1].split(' |')[0];
  await probe(input, { paths: names, loaded: [] });
  for (const name of names) {
    await probe('$' + name + ' 检查这个本地示例。', { paths: names, loaded: [name] });
  }
  fs.renameSync(path.join(cwd, '.agents'), path.join(home, 'removed'));
  await probe(names.map(n => '$' + n).join(' '), { paths: [], loaded: [] });
}

run().finally(() => {
  server.close();
  fs.rmSync(home, { recursive: true, force: true });
}).catch(error => { console.error(error); process.exitCode = 1; });
