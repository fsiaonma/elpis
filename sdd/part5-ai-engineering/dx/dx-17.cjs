// 输入是两个已独立安装且获准运行的空应用目录。每次启动独立 Node 进程。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const roots = process.argv.slice(2).map(dir => fs.realpathSync(dir));
assert.equal(roots.length, 2);
const probe = `
const mode = process.argv[1];
const loaded = () => Object.keys(require.cache);
(async () => {
  if (mode === 'core') {
    require('@fsiaonma/elpis/core').loadCapabilityDefinition('stock.read');
  } else if (mode === 'job') {
    const { jobStart } = require('@fsiaonma/elpis');
    const value = await jobStart('ping', { bootstrap: { aiRuntime: false } });
    if (value !== 42) throw Error('job failed');
  } else {
    require('./agent.js');
  }
  process.once('beforeExit', () => {
    const names = loaded().map(s => s.split('node_modules/').at(-1));
    console.log('MEASURE', names.length, names.some(s => s.startsWith('@nestjs/')),
      names.some(s => s.startsWith('@langchain/')));
  });
})().catch(e => { console.error(e); process.exitCode = 1; });
`;
const times = [[], []];
for (const mode of ['core', 'job', 'agent']) {
  for (let round = 0; round < 3; round++) {
    for (const i of round % 2 ? [1, 0] : [0, 1]) {
      const base = roots[i];
      const cwd = fs.mkdtempSync(path.join(base, 'probe-'));
      try {
        fs.cpSync(path.join(base, 'node_modules/@fsiaonma/elpis/examples/stock'), cwd, { recursive: true });
        fs.mkdirSync(path.join(cwd, 'dist/jobs'), { recursive: true });
        fs.writeFileSync(path.join(cwd, 'dist/jobs/ping.job.js'), "module.exports = { name: 'ping', run: () => 42 };");
        for (const name of ['default', 'local']) {
          fs.mkdirSync(path.join(cwd, 'config'), { recursive: true });
          fs.writeFileSync(path.join(cwd, 'config/config.' + name + '.js'), 'module.exports = {};');
        }
        const start = performance.now();
        const text = execFileSync(process.execPath, ['-e', probe, mode],
          { cwd, encoding: 'utf8', timeout: 15000, env: { PATH: process.env.PATH, _ENV: 'local' } });
        times[i].push(Math.round(performance.now() - start));
        if (mode === 'agent') assert.match(text, /answer-mismatch -> passed \(fixed\)/);
        const info = text.match(/^MEASURE (\d+) (\w+) (\w+)/m);
        assert.ok(info, mode);
        assert.equal(info[2], String(mode !== 'core'));
        if (mode !== 'agent') assert.equal(info[3], 'false');
        if (round === 0) console.log(mode, i, info[0]);
      } finally {
        fs.rmSync(cwd, { recursive: true, force: true });
      }
    }
  }
  console.log(mode, JSON.stringify(times));
  times.forEach(values => { values.length = 0; });
}
