// Inspect the first request only. No account, real model, tool output or saved prompt.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'elpis-skill-'));
const cwd = path.join(home, 'project');
const skill = path.join(cwd, '.agents/skills/elpis-dev/SKILL.md');
const source = fs.readFileSync(path.resolve(__dirname, '../../skills/elpis-dev/SKILL.md'), 'utf8');
const body = source.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
const requests = [];
const server = http.createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/v1/responses') return res.writeHead(404).end();
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const data = Buffer.concat(chunks).toString();
  requests.push({
    path: data.includes('elpis-dev/SKILL.md'),
    body: data.includes(JSON.stringify(body).slice(1, -1))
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
  assert.ok(body.startsWith('# Elpis'));
  fs.mkdirSync(path.dirname(skill), { recursive: true });
  fs.writeFileSync(skill, source);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  fs.writeFileSync(path.join(home, 'config.toml'), [
    'model_provider="probe"', 'model="gpt-5.4"', '[model_providers.probe]', 'name="probe"',
    'base_url="http://127.0.0.1:' + server.address().port + '/v1"', 'wire_api="responses"',
    'request_max_retries=0', 'stream_max_retries=0'
  ].join('\n'));
  const input = fs.readFileSync(path.join(__dirname, 'spec.md'), 'utf8').split('| A · 新建传统应用 | ')[1].split(' |')[0];
  await probe(input, { path: true, body: false });
  await probe('$elpis-dev ' + input, { path: true, body: true });
  fs.unlinkSync(skill);
  await probe('$elpis-dev ' + input, { path: false, body: false });
}

run().finally(() => {
  server.close();
  fs.rmSync(home, { recursive: true, force: true });
}).catch(error => { console.error(error); process.exitCode = 1; });
