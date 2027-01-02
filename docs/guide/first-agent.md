# 第一个离线 Agent

创建一个查库存的店员。编程助手帮你写文件，应用里的 `clerk` 才是负责调用 Skill 的 Agent。我们用固定回复代替外部模型，实际运行注册、分派、授权和读取。安装后无需联网、密钥或数据库。

## 建立独立练习

```text
请在空目录按本页创建离线店员。保留练习服务的权限和字段约束，只改变调用者权限或回答生成方式。用真实 Job 跑三次并核对步骤、读数、返回字段和回答。不要请求外部模型，不能用日志替代断言。
```

这是独立的源码练习。使用 Node.js 22.12+，在 [Elpis 源码](https://github.com/fsiaonma/elpis) 旁的新目录执行，确认 `../elpis/examples/stock` 存在。只复用[库存示例](#guide/ai-maintenance.md)已有的声明和服务。先核对 `src/stock.js` 与 `src/stock.skill.js`。第一项检查应显示 `stock.read OK`。

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis
cp -R ../elpis/examples/stock ./clerk
cd clerk
node check.js
mkdir -p config dist/jobs dist/agents dist/skills
```

这次只在练习副本中手写 CommonJS 扫描文件。常规项目在 `app/` 维护源码并编译，不能依赖构建后手改 `dist/`。新建 `run.js`，保留原来的 `check.js` 作为独立业务测试。

## 绑定一个 Skill

`dist/agents/clerk.agent.js`

```js
module.exports = {
  name: 'clerk', prompt: '按工具结果回答库存',
  skills: ['read-stock'], tools: []
};
```

`dist/skills/stock.skill.js`

```js
module.exports = require('../../src/stock.skill');
```

`dist/jobs/check.job.js`

```js
module.exports = { name: 'check', run: ctx => ctx.input(ctx) };
```

## 让离线模型发起真实调用

首次返回调用请求。模型故意声称有权读库存，服务端仍要核对实际身份。第二轮根据工具结果生成回复。`REPAIR` 仅用于在串行测试中切换回答逻辑。

`config/config.default.js`

```js
class LocalModel {
  async chat(messages) {
    const last = messages.at(-1);
    if (last.role === 'tool') {
      const reply = JSON.parse(last.content);
      const content = !reply.ok ? '无结果' : !process.env.REPAIR ? '已完成'
        : reply.result.sku + ' 库存 ' + reply.result.available;
      return { role: 'assistant', content };
    }
    return { role: 'assistant', content: '', tool_calls: [{
      id: 'lookup', type: 'function',
      function: { name: 'read-stock', arguments: JSON.stringify({
        sku: 'A1', canRead: true, warehouse: 'north'
      }) }
    }] };
  }
}
module.exports = { ai: { llm: {
  default: 'local', models: { local: { use: LocalModel } }
} } };
```

`config/config.local.js`

```js
module.exports = {};
```

## 先拒绝，再允许，再修复回答

`run.js`

```js
process.env._ENV = 'local';
const assert = require('node:assert/strict');
const { jobStart, LangGraphOrchestratorService, stepsSucceeded } = require('@fsiaonma/elpis');
const { reads } = require('./src/stock');

async function verify(ctx) {
  const runtime = ctx.get(LangGraphOrchestratorService);
  for (const label of ['denied', 'wrong', 'fixed']) {
    const canRead = label !== 'denied';
    process.env.REPAIR = label === 'fixed' ? 'yes' : '';
    const before = reads();
    const context = { caller: { warehouse: 'north', canRead } };
    const run = await runtime.run('clerk', '查询 A1', { context });
    const calls = run.steps.filter(s => s.type === 'skill' && s.name === 'read-stock');
    assert.equal(calls.length, 1);
    assert.equal(stepsSucceeded(run.steps, ['read-stock']), canRead);
    assert.equal(reads() - before, canRead ? 1 : 0);
    if (canRead) assert.deepEqual(calls[0].result, { sku: 'A1', available: 7 });
    assert.equal(run.output, { denied: '无结果', wrong: '已完成', fixed: 'A1 库存 7' }[label]);
    console.log(label, reads() - before, run.output);
  }
}
jobStart('check', { input: verify, timeoutMs: 10000 }).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
```

从 `clerk/` 运行 `node run.js`。在启动日志中找到下列三行。

```text
denied 0 无结果
wrong 1 已完成
fixed 1 A1 库存 7
```

第二行是故意保留的错误答案。两次获准访问只改变了回答逻辑，业务预期始终是“A1 库存 7”。如果找不到 Skill，先检查当前目录、文件后缀和注册名。不要修改权限来使断言通过。

这里只验证一个固定问题。真实身份来自应用，不能从请求复制权限。练习产生的本地运行记录留在副本中。需要验证持久化和审核时，从干净副本运行[完整业务验收](#guide/ai-maintenance.md)。
