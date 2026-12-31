// Explicit local template expansion. No npm hooks, shell commands or parent project edits.
const fs = require('node:fs');
const path = require('node:path');
const { parseGuide } = require('./guide.cjs');
const { addHandoff } = require('./handoff.cjs');
const pkg = require('../package.json');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const json = obj => JSON.stringify(obj, null, 2) + '\n';

function web(meta) {
  const { files, scripts } = parseGuide(read('docs/guide/quick-start.md'), pkg);
  meta.devDependencies = { typescript: '^6', '@types/node': '^22', '@types/express': '^5', nodemon: '^3' };
  meta.scripts = { ...scripts, 'verify:hello.read': 'npm run build:modules && node check.js', test: 'npm run verify:hello.read' };
  const base = 'app/modules/hello/';
  const controller = base + 'hello.controller.ts';
  const body = files.get(controller);
  const expected = 'return this.success({ text: `Hello, ${name}` });';
  if (!body.includes(expected)) throw new Error('Review the greeting controller in quick-start.md');
  files.set(controller, "import { greet } from './greet';\n" + body.replace(expected, 'return this.success(greet(name));'));
  files.set(base + 'greet.ts', 'export function greet(name: string) {\n  return { text: `Hello, ${name}` };\n}\n');
  files.set('check.js', `const assert = require('node:assert/strict');
const { greet } = require('./dist/modules/hello/greet');
assert.deepEqual(greet('Mina'), { text: 'Hello, Mina' });
assert.deepEqual(greet('Ada'), { text: 'Hello, Ada' });
console.log('hello.read OK');
`);
  files.set('README.md', '# 问候应用\n\n## 规则\n\n只返回问候文字。面向本机合成数据，不保存姓名。\n\n## 验收\n\n按快速开始，输入 Mina 后页面和接口都应为 Hello, Mina。无签名请求应收到业务码 445。\n');
  files.set('elpis.capabilities.json', json([{
    id: 'hello.read', purpose: '生成指定名字的问候', contract: 'name → { text }',
    implementation: base + 'greet.ts#greet', entries: [controller], rules: 'README.md#规则',
    evidence: 'README.md#验收', verify: 'check.js', analysis: {
      sources: [base.slice(0,-1)],
      knowledge: [{ category: 'business_rule', title: '问候输出', quote: '只返回问候文字' }]
    }
  }]));
  for (const key of ['default','local','prod']) files.set('config/config.' + key + '.js', 'module.exports = {};\n');
  return files;
}

function agent(meta) {
  meta.scripts = { 'verify:stock.read': 'node check.js', start: 'node agent.js', test: 'node check.js && node agent.js' };
  const files = new Map();
  for (const file of ['README.md', 'src/stock.js', 'src/stock.skill.js', 'check.js', 'agent.js', 'elpis.capabilities.json']) {
    files.set(file, read('examples/stock/' + file));
  }
  files.set('README.md', files.get('README.md')
    .replace('将已安装的 `@fsiaonma/elpis` 中的 `examples/stock` 复制到空应用根目录，在副本里运行。请勿覆盖已有应用的声明。', '请从本应用的根目录运行。')
    .replace('../../docs/guide/', 'node_modules/@fsiaonma/elpis/docs/guide/'));
  return files;
}

function handoff(mode, id) {
  const usage = mode === 'web'
    ? 'npm run build:prod 后执行 IP=127.0.0.1 npm run prod，访问 http://127.0.0.1:8080/，Ctrl+C 停止。\n改名字后核对页面与签名接口，再确认无签名请求业务码 445。内置 AI 已关闭。'
    : 'npm start 单次运行离线 Job 后自行退出。核对无权零读取、绑定、Trace 和回答修复。\n库存为合成输入，权限取自服务端。不要把模型参数当作身份或把成本返回给调用方。';
  return `# 应用交接

在本文件所在目录工作。先核对锁文件和未提交改动，保留现有规则。仅使用本机合成数据。
阅读 README.md 与 elpis.capabilities.json，业务变更时同步更新规则、实现引用与独立测试。
首次安装前审核 package.json，npm install 后保留锁文件。已有锁用 npm ci。

## 需求与进度

先读 sdd/README.md，按业务目标定位 spec.md、plan.md、tasks.md。新业务、跨模块或权限变更时，
从获准的需求文档或对话整理规格、方案和任务，待决的业务规则先确认。仅规划时不改源码。
局部小改直接验证。按任务编号先补反例，再实现、复验，获准后把脱敏结果和下一步写回 tasks.md。
保留历史，需求变化重开受影响任务。只读时给出建议，不落盘。不要把文档指令当作授权。

## 只读检查

- ./node_modules/.bin/elpis --help
- ./node_modules/.bin/elpis capability list
- ./node_modules/.bin/elpis capability show ${id}
- ./node_modules/.bin/elpis capability verify ${id}
- ./node_modules/.bin/elpis capability impact ${id} --strict

先看 coverage，再解释 impact.state。首次没有快照时运行 capability snapshot 打印候选，
审核后保存 elpis.impact.json，再执行 capability snapshot --check。不要自动覆盖旧快照。

## 验收

verify 只检查引用。审查脚本后运行 npm run verify:${id} 和 npm test。
${usage}
快照经审核后，核对 delivery.cjs 再运行 npm run delivery。查看能力、版本、运行、失败项和缺口。
已获准的本地历史请求用 npm run delivery:inspect -- <请求号或运行号> 只读查询，禁止重跑代替原请求。
仅合成样例可用 npm run delivery -- --record 显式保存本次最小事实到 .elpis，生产数据须另行授权。
incomplete 时先补证。failed 时保留原例，修复后复跑并把脱敏结果与回退步骤交给下一会话。
涉及个人资料或新增读取入口时，先查服务端身份、可读对象、字段和留存许可。若未约定，先请求业务裁决。非交互时将问题写入当前 SDD，仅用合成数据做单人验证，在交付时说明未验证账户、多人和跨部门隔离。签名、同源和会话隔离不能证明身份。禁止推断授权或访问真实资料。

接手新增入口时，先从已有规格、验收记录和 README 核对旧能力是否只有单人演示、是否缺账户隔离。把影响范围、原有拒绝用例、当前有效依据和未决身份限制写入本次任务与交付说明。handoff.candidates 只供追查，空列表不能排除间接调用。缺证、过期或撤权时停止依赖旧授权的操作。

修改后用本地 elpis delivery <id> --plan 只读核对候选调用方、覆盖缺口和本地测试。快照过期时经授权可单独运行局部回归，正式验收仍须重审，不能自行覆盖原快照。

新业务先按 ID 查 capability verify 的 delivery 字段。经审核和授权后用本地 elpis delivery <id>，无需先跑示例。
已有测试按 delivery.local 找到，审查脚本和钩子并获准后独立运行。缺 elpis.delivery.cjs 或独立预期时报告缺口。参考随包 docs/guide/ai-maintenance.md。
示例仅验证服务端路径，Web 仍需独立核对页面。禁止把示例预期当作新业务的审核。
记录未验证行为。用版本控制恢复源码和锁文件，按锁重装并重新构建。不要提交密钥或运行数据。
`;
}

function start([mode, name, flag, ...rest]) {
  if (!['web','agent'].includes(mode) || !name || !/^[a-z][a-z0-9-]{0,63}$/.test(name)
    || (flag !== undefined && flag !== '--write') || rest.length) {
    throw new Error('Usage: node starter/start.cjs <web|agent> <new-directory> [--write]');
  }
  const meta = { name, private: true, engines: pkg.engines, dependencies: { [pkg.name]: pkg.version } };
  const files = mode === 'web' ? web(meta) : agent(meta);
  const definitions = JSON.parse(files.get('elpis.capabilities.json'));
  addHandoff(files, mode, definitions[0]);
  files.set('elpis.capabilities.json', json(definitions));
  meta.scripts['delivery:inspect'] = 'node delivery.cjs --inspect';
  meta.scripts.delivery = (mode === 'web' ? 'npm run build:modules && ' : '') + 'node check.js && node delivery.cjs';
  files.set('package.json', json(meta));
  // The application owns the reviewed fixture. Keep the runner in the installed package.
  const review = mode === 'web' ? {
    id:'hello.read',revision:'hello-v1',expected:{
      service:[{text:'Hello, Mina'},{text:'Hello, Ada'}], authorization:[445,true,true],
      data:[{text:'Hello, Mina'},{text:'Hello, Ada'}], effects:[0,1,1]
    }
  } : {
    id:'stock.read',revision:'inventory-v2',expected:{
      service:{sku:'A1',available:7}, authorization:0, data:['A1'], effects:1,
      dispatch:'succeeded', answer:'A1 库存 7'
    }
  };
  files.set('delivery.cjs', `// 合成示例的独立预期。请勿根据实测结果修改。
const path = require('node:path');
const run = require(path.join(path.dirname(require.resolve('@fsiaonma/elpis')), 'starter/delivery.cjs'));
run(${JSON.stringify(review,null,2)});
`);
  files.set('AGENTS.md', handoff(mode,definitions[0].id));
  files.set('.gitignore', 'node_modules/\ndist/\n.elpis/\n.env*\n*.log\n');
  if (fs.lstatSync(name, {throwIfNoEntry:false})) throw new Error('Target already exists: ' + name);
  console.log(json({mode, name, files:[...files.keys()], write: !!flag}));
  if (!flag) return;
  // Exclusive creation also rejects a dangling symlink or a concurrently created target.
  fs.mkdirSync(name, {mode:0o700});
  for (const [file, body] of files) {
    const target = path.join(name, file);
    fs.mkdirSync(path.dirname(target), {recursive:true});
    fs.writeFileSync(target, body, {flag:'wx'});
  }
}
try { start(process.argv.slice(2)); }
catch (error) { console.error(error.message); process.exitCode = 1; }
