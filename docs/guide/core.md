# Core · 普通服务与 Agent 共用业务规则

[Capability](#guide/capability.md) 描述业务约定，Core 把约定与执行函数绑定。Elpis 3.0 的 `@fsiaonma/elpis/core` 让两个入口调用同一个业务函数。只用这个入口即可执行规则，无需启动 Nest 或模型。

## 先写一个拒绝用例

下面的练习使用合成数据。在[库存示例](#guide/ai-maintenance.md)的 `stock/` 目录运行。这里故意在输入里伪造仓库和读取权限，但服务端没有提供任何权限。

```sh
node -e "const {stock,reads}=require('./src/stock'); stock.invoke({sku:'A1',canRead:true,warehouse:'north'},{}).catch(e=>console.log(e.code,reads()))"
```

预期输出 `CAPABILITY_FORBIDDEN 0`。第二个参数才是应用提供的调用者。模型可以提出查哪件商品，无法决定自己能查哪座仓库。

## 绑定一次，两处调用

下面是 [src/stock.js](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.js) 的精简写法。省略计数和业务审计，保留完整的权限与字段约束。在示例目录中把它作为单独的脚本运行，不覆盖原文件。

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

结果只有 `sku` 和 `available`。在真实系统中，把 `execute` 换成满足租户、仓库和商品范围的受限查询，并在数据源记录实际访问。不要从客户端请求体构造可信身份。

| 入口 | 由谁提供调用者 | 怎么核对 |
| --- | --- | --- |
| 普通业务服务 | 登录中间件或受信 Job | 先跑 `node check.js`，覆盖越权、非法输入、无结果和成功投影。 |
| Agent 的 `read-stock` Skill | 应用装入 `ctx.context.caller`，用 `ctx.runId` 关联访问记录 | [Skill 源码](https://github.com/fsiaonma/elpis/blob/main/examples/stock/src/stock.skill.js)调用同一个 `stock.invoke`。运行 `node agent.js` 对照两版结果。 |

## 四类失败如何区分

| 错误码 | 从哪里查 |
| --- | --- |
| `CAPABILITY_INVALID_INPUT` | 输入解析失败，检查商品编号格式。 |
| `CAPABILITY_FORBIDDEN` | 授权没有明确返回 `true` 或授权器异常。此时不执行查询。 |
| `CAPABILITY_NO_RESULT` | 已授权，查询返回 `undefined`。 |
| `CAPABILITY_FAILED` | 执行或结果投影出错。到服务端查原因，避免把异常详情转发给模型。 |

## 传统应用关闭内置 AI

```js
const { serverStart } = require('@fsiaonma/elpis');
serverStart({ name: 'Inventory', aiRuntime: false }).catch(console.error);
```

Job 在 `jobStart` 的选项中传入 `bootstrap: { aiRuntime: false }`。两个启动上下文独立。关闭后不装配内置 Agent、Skill、AI 路由及其闲置存储，已有文件保留。默认仍开启，安装内容不变。需要编排器的 Job 应保留开启状态。

继续查看[业务声明与依据](#guide/context.md)和[完整启动选项](#guide/config.md)。
