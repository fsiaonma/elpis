# Core · 普通服务与 Agent 共用业务规则

[Capability](#guide/capability.md) 描述业务约定。Core 把应用提供的解析、授权、取数和字段筛选函数绑定在一起。让普通服务和 Skill 都走 `invoke(raw, caller)`，就能在同一处检查访问范围。普通 Node.js 应用可以直接使用 `@fsiaonma/elpis/core`，无需启动 Nest 或模型。

## 先写一个拒绝用例

下面的练习使用合成数据。在[库存示例](#guide/ai-maintenance.md)的 `stock/` 目录运行。这里故意在输入里伪造仓库和读取权限，但服务端没有提供任何权限。

```sh
node -e "const {stock,reads}=require('./src/stock'); stock.invoke({sku:'A1',canRead:true,warehouse:'north'},{}).catch(e=>console.log(e.code,reads()))"
```

预期输出 `CAPABILITY_FORBIDDEN 0`。第二个参数才是应用提供的调用者。模型可以提出查哪件商品，无法决定自己能查哪座仓库。

## 绑定一次，两处调用

`loadCapabilityDefinition` 从当前目录读取[声明文件](#guide/capability-reference.md)，只取指定 ID 的公开定义。`bindCapability` 返回 `definition` 和 `invoke`。应用调用 `invoke` 时才会按顺序执行以下四步。

| 步骤 | 库存查询的约束 |
| --- | --- |
| `parse(raw)` | 只提取格式合法的商品编号，丢弃外部输入中的仓库和权限 |
| `authorize(sku, caller)` | 用应用提供的调用者检查权限，只有明确返回 `true` 才继续 |
| `execute(sku, caller)` | 按授权范围读取，记录实际访问。查无结果时返回 `undefined` |
| `present(value)` | 只组装允许返回的字段，原始记录中的成本留在服务端 |

下面是 [src/stock.js](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.js) 的精简写法。省略计数和业务审计，在 `stock/` 中作为单独的脚本运行，不覆盖原文件。

```js
const { bindCapability, loadCapabilityDefinition } = require('@fsiaonma/elpis/core');

const stock = bindCapability(loadCapabilityDefinition('stock.read'), {
  parse(input) {
    if (typeof input?.sku !== 'string' || !/^[A-Z][0-9]+$/.test(input.sku)) {
      throw new Error('Invalid SKU');
    }
    return input.sku;
  },
  authorize(sku, caller) {
    return caller?.warehouse === 'north' && caller.canRead === true;
  },
  execute(sku) {
    if (sku === 'A1') return { sku, available: 7, cost: 42 };
  },
  present({ sku, available }) {
    return { sku, available };
  },
});

stock.invoke({ sku: 'A1' }, { warehouse: 'north', canRead: true }).then(console.log);
```

这里的调用者和数据都是演示值。实际应用要从已验证的会话或受信 Job 取得身份，按租户、仓库和商品授权，并把相同的限制带入查询。不能从请求体或模型参数复制权限。

### 对照两个入口

在 `stock/` 新建 `check-core.cjs`，直接加载示例原有的服务和 [read-stock Skill](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.skill.js)。先让两个入口都收到伪造的权限，再由服务端授予权限。断言比较完整对象，多出一个 `cost` 字段也会失败。

```js
// check-core.cjs
const assert = require('node:assert/strict');
const { stock, reads } = require('./src/stock');
const skill = require('./src/stock.skill');

async function check() {
  const input = { sku: 'A1', warehouse: 'north', canRead: true };
  const denied = { code: 'CAPABILITY_FORBIDDEN' };
  await assert.rejects(stock.invoke(input, {}), denied);
  await assert.rejects(skill.execute(input, { context: {} }), denied);
  const before = reads();
  assert.equal(before, 0);

  const caller = { warehouse: 'north', canRead: true };
  const expected = { sku: 'A1', available: 7 };
  assert.deepEqual(await stock.invoke(input, caller), expected);
  assert.equal(reads(), 1);
  const ctx = { runId: 'local-check', context: { caller } };
  assert.deepEqual(await skill.execute(input, ctx), expected);
  assert.equal(reads(), 2);
  console.log('stock.read OK', before, reads());
}

check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
```

执行 `node check-core.cjs`，预期 `stock.read OK 0 2`。前两次拒绝共读取 0 次，随后两个入口各读 1 次。这里直接调用了 `execute`，尚未检查 Agent 的注册与分派。再跑 `node agent.js`，按[库存验收](#guide/capability.md#再验证真实结果)核对步骤和回答。

### 接入 Controller 和 Service

在 Nest 应用中，Service 可以持有绑定，把当前用户留在每次调用里。以仓库的 `project.query` 项目摘要为例，它和前面的库存练习是两个独立示例。

1. [Controller](https://github.com/fsiaonma/elpis/blob/main/examples/project-query/app/modules/project-query/project-query.module.ts) 从查询参数取项目键 `key`，从已认证请求取 `request.userId`，调用 `this.query.capability.invoke(key, request.userId)`。
2. [ProjectQuery 服务](https://github.com/fsiaonma/elpis/blob/main/examples/project-query/app/modules/project-query/project-query.ts) 检查 `policy.canRead(userId, key)`，再查询并核对记录的项目键。默认只投影 `key`、`modelKey`、`name`、`desc`，额外的 `homePage` 需显式允许。
3. 由服务端调用 `agentContext(userId)`，将限定到本次用户的函数放进运行上下文。[Skill](#ai/skill.md) 只能传项目键，无需持有整个 Service。单例 Service 不保存当前用户。

```ts
// ProjectQuery 的实例方法
agentContext(userId: string | undefined) {
  return { queryProject: (key: unknown) => this.capability.invoke(key, userId) };
}
```

**分开核对三道权限边界**。内置 [AI HTTP](#ai/api.md) 由应用的 `ai.access` 策略决定能否运行 Agent、调用 Skill。Core 再检查当前用户能否读取该对象，并限制业务结果字段。最后，策略的 `present` 决定能交付给浏览器的回答。接口签名无法提供用户身份，结果压缩也不能代替字段筛选。

这条规则只覆盖已接入的项目摘要接口和 Skill。原来的菜单接口仍要独立核查。验收时让两处入口分别尝试越权查询，再对照允许的完整字段列表。即使模型没有提到首页地址，业务结果多出未获准的 `homePage` 也要判失败。

## 四类失败如何区分

| 错误码 | 从哪里查 |
| --- | --- |
| `CAPABILITY_INVALID_INPUT` | 输入解析失败，检查商品编号格式。 |
| `CAPABILITY_FORBIDDEN` | 授权没有明确返回 `true` 或授权器异常。此时不执行查询。 |
| `CAPABILITY_NO_RESULT` | 已授权，查询返回 `undefined`。 |
| `CAPABILITY_FAILED` | 执行抛错，或投影函数缺失、抛错、返回 `undefined`。在服务端排查，避免把异常详情转发给模型。 |

## 传统应用关闭内置 AI

```js
const { serverStart } = require('@fsiaonma/elpis');
serverStart({ name: 'Inventory', aiRuntime: false }).catch(console.error);
```

Job 在 `jobStart` 的选项中传入 `bootstrap: { aiRuntime: false }`。两个启动上下文独立。关闭后不装配内置 Agent、Skill、AI 路由及其闲置存储，已有文件保留。默认仍开启，安装内容不变。需要编排器的 Job 应保留开启状态。

继续查看[业务声明与依据](#guide/context.md)和[完整启动选项](#guide/config.md)。
