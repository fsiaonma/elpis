// Explicit audit only. Usage: node sdd/part5-ai-engineering/apps/check-ci.cjs <id> /absolute/path/to/checkout
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { load } = require('js-yaml');
const [id, dir] = process.argv.slice(2);
const row = require('./apps.json').find(app => app.id === id);
assert.ok(row && path.isAbsolute(dir));
const read = file => fs.readFileSync(path.join(dir, '.github/workflows', file),'utf8');
const file = read('verify-elpis.yml');
const ci = load(file);
assert.deepEqual(ci.permissions, {contents:'read'});
assert.deepEqual(Object.keys(ci.on), ['pull_request']);
assert.doesNotMatch(file,/secrets\.|pull_request_target|continue-on-error|LENS_SKIP/);
const { steps } = ci.jobs.check;
const commands = steps.filter(s => s.run).map(s => s.run);
const install = commands.indexOf('npm ci --ignore-scripts --no-audit --no-fund');
assert.ok(install >= 0);
let index = install;
for (const cmd of ['verify:elpis',...row.commands,'verify:impact','verify:business']) {
  const next = commands.indexOf('npm run '+cmd);
  assert.ok(next > index, cmd);
  index = next;
}
assert.ok(commands.some(c => c.startsWith('node scripts/check-site.cjs')));
if (id === 'lens') assert.ok(commands.some(c => c.includes('playwright install') && c.includes('chromium')));
if (id === 'radar') {
  const deploy = load(read('update-news.yml'));
  const collect = deploy.jobs.collect.steps;
  const write = collect.filter(s => s.run?.endsWith(' save') || s.run === 'node scripts/pages.mjs');
  assert.equal(write.length,3);
  assert.ok(write.every(s => s.if === write[0].if && s.if.includes("github.event_name != 'push'") && s.if.includes('!contains(')));
  const offline = collect.find(s => s.run === 'node scripts/pages.mjs --offline');
  assert.ok(offline.if.includes("github.event_name == 'push'") && offline.if.includes('[static-only]'));
  assert.ok(!offline.env);
  assert.equal(deploy.on.schedule.length,2);
}
console.log('CI plan OK',id);
