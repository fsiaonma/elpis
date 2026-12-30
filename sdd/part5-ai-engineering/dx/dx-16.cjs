// 比较写入和复制，不暴露外部输出路径，不执行从用户输入构造的命令。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { parseGuide, checkPackage } = require('../../../scripts/quick-start/guide');
const app = fs.realpathSync(process.argv[2]);
checkPackage(app);
const root = fs.mkdtempSync(path.join(app, 'creation-'));
const read = file => fs.readFileSync(path.resolve(__dirname, '../../../docs/guide/' + file + '.md'), 'utf8');
const { files, scripts } = parseGuide(read('quick-start'));
files.set('package.json', JSON.stringify({ private: true, scripts }));
for (const name of ['default', 'local', 'prod']) files.set('config/config.' + name + '.js', '');
const agent = new Map();
const guide = read('first-agent');
for (const name of ['config/config.default.js', 'config/config.local.js', 'dist/jobs/check.job.js',
  'dist/agents/clerk.agent.js', 'dist/skills/stock.skill.js', 'run.js']) {
  const content = guide.split('`' + name + '`\n\n```js\n')[1].split('```')[0];
  agent.set(name, content);
}
const base = path.join(app, 'node_modules/@fsiaonma/elpis/examples/stock');
for (const name of ['README.md', 'elpis.capabilities.json', 'src/stock.js', 'src/stock.skill.js', 'check.js', 'agent.js']) {
  agent.set(name, fs.readFileSync(path.join(base, name), 'utf8'));
}

function create(target, items, interrupt) {
  fs.mkdirSync(target);
  try {
    for (const [name, body] of items) {
      const file = path.join(target, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, body, { flag: 'wx' });
      if (interrupt) throw new Error('interrupted');
    }
  } catch (error) {
    fs.rmSync(target, { recursive: true, force: true });
    throw error;
  }
}

try {
  for (const [kind, items] of [['web', files], ['agent', agent]]) {
    const template = path.join(root, kind + '-template');
    const copy = path.join(root, kind + '-copy');
    const target = path.join(root, kind + '-candidate');
    create(template, items);
    fs.cpSync(template, copy, { recursive: true });
    assert.throws(() => create(target, items, true), /interrupted/);
    assert.equal(fs.existsSync(target), false);
    create(target, items);
    assert.throws(() => create(target, items), { code: 'EEXIST' });
    for (const [name, body] of items) {
      for (const dir of [copy, target]) assert.equal(fs.readFileSync(path.join(dir, name), 'utf8'), body);
    }
    if (kind === 'agent') {
      const result = execFileSync(process.execPath, ['run.js'], { cwd: target, encoding: 'utf8', timeout: 15000 });
      assert.match(result, /fixed 1 A1 库存 7/);
    } else {
      assert.match(files.get('server.js'), /aiRuntime: false/);
      execFileSync(process.execPath, [path.join(app, 'node_modules/typescript/bin/tsc'), '-p', '.'], {
        cwd: target, timeout: 15000, stdio: 'inherit'
      });
      assert.ok(fs.existsSync(path.join(target, 'dist/modules/hello/hello.module.js')));
    }
    console.log(kind, items.size, 'identical, recovered');
  }
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
