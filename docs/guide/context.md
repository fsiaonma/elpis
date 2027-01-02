# Context · 给编程助手一份可以核对的业务说明

接手库存查询时，有两件事只看函数名猜不出来。为什么查询结果里没有成本？为什么拒绝请求时连一次数据库读取都不允许？把决策和测试登记在项目里，下一次会话可以沿着文件引用查证。

## 接手陌生项目，先找约定

从[库存示例](#guide/ai-maintenance.md)的 `stock/` 目录开始，只读声明、规则和测试。Context 帮你从业务名称找到原文，无需启动应用。发现冲突时先请负责人确认，再把已核实的约束交给 [RepoMap](#guide/repomap.md) 查影响。

## 交给编程助手

```text
只读查找库存查询的业务 ID。列出允许返回的字段、拒绝条件、各自的文件和原文位置。区分历史决定和当前测试。列出查不到的规则，不运行脚本，不改声明。
```

核对返回值是否排除成本、拒绝是否零读取。文件存在仅证明可定位。

[查字段与排错](#guide/maintenance-reference.md#context)

## 从一个业务 ID 开始

在[库存示例](#guide/ai-maintenance.md)的 `stock/` 目录执行。下列命令只检查本地文件。

```sh
../node_modules/.bin/elpis capability list
../node_modules/.bin/elpis capability show stock.read
../node_modules/.bin/elpis capability verify stock.read
```

`show` 读取 `elpis.capabilities.json`。找到 `view` 后先看这些字段。

| 字段 | 样例值 | 下一步 |
| --- | --- | --- |
| `contract` | `{ sku } → { sku, available }` | 确认允许返回的字段。 |
| `implementation` | `src/stock.js#stock` | 阅读授权、读取和投影逻辑。 |
| `rules` 和 `evidence` | `README.md`、`README.md#decision` | 找到成本留在服务端的理由。 |
| `verify` | `check.js` | 先读脚本，确认可在当前环境运行。 |
| `bindings` | `read-stock` | 这是预期 Skill，运行时绑定还需单独核实。 |

这时即使四个引用都显示 `present`，`registration` 仍为 `unknown`，`acceptance` 仍为 `not-run`。检查文件是否存在不会启动服务，也不会替你执行业务验收。

## 把约定关联到可复查的原文

下面是[仓库示例声明](https://github.com/fsiaonma/elpis/blob/main/examples/stock/elpis.capabilities.json)里 `analysis` 的内容。它只扫描 `src`，并为规则文件和验证脚本各保留一条依据。

```json
{
  "sources": ["src"],
  "knowledge": [
    { "category": "business_rule", "title": "输出边界", "quote": "成本只留在服务端" },
    { "category": "business_scenario", "title": "拒绝后零读取", "quote": "assert.equal(reads(), 0)" }
  ]
}
```

`capability snapshot` 会记录引文位置。规则原文变化时，先核对业务决定，再接受新位置。也可以省略 `quote`，用在对应文件中仅出现一次的公开标题定位。引文缺失或不唯一时需要人工复核。

## 接入自己的项目

1. 选一项有明确权限和输出边界的业务，确定稳定的 ID。声明文件是数组，先从样例复制一项并替换实际路径。
2. 把允许返回的字段、拒绝条件和测试入口写进受版本管理的文件。不要把客户数据、密钥或原始生产 Trace 放入声明。
3. 运行 `show` 和 `verify`。阅读测试后单独执行。用 [RepoMap](#guide/repomap.md) 核对调用方，用 [Observe](#guide/observe.md) 核对当前部署是否真的运行了这个实现。

Context 引用的是团队确认的规则和证据。需要从文档库按语义检索内容时，参阅 [RAG](#ai/rag.md)。
