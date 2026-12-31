# Capability 声明与核验

初次使用先看[业务能力](#guide/capability.md)。本页说明三个离线命令分别读取什么，以及如何在运行中的应用核对 Skill。

## 最小声明

在应用根目录创建普通文件 `elpis.capabilities.json`，顶层是 JSON 数组。CLI 和 `loadCapabilityDefinition(id)` 从**进程当前工作目录**读取，不向父目录查找。部署时也要核对启动目录。声明是公开资料，不写密钥、用户数据或私有请求内容。

下面是能用 `show` 查看的一条最小定义。[随包库存示例的完整声明](https://github.com/fsiaonma/elpis/blob/main/examples/stock/elpis.capabilities.json)还列出了 Skill、规则、验收文件和分析范围。做对照时请保留 `stock/` 中的原文件。

```json
[
  {
    "id": "stock.read",
    "purpose": "查询授权仓库的可用库存",
    "contract": "{ sku } → { sku, available }",
    "implementation": "src/stock.js#stock"
  }
]
```

| 字段 | 类型 | 写什么 |
| --- | --- | --- |
| `id` | 必填字符串 | 在整个数组内唯一的业务标识。保持稳定，以便关联多次变更 |
| `purpose` | 必填字符串 | 人能检索到的用途，说明操作对象和范围 |
| `contract` | 必填字符串 | 输入与允许返回的结果。由应用代码实际校验和筛选 |
| `implementation` | 必填字符串 | 实现位置，可在路径后写 `#` 和符号名。加载声明不会导入此模块 |
| `entries` | 可选字符串数组 | 页面、接口等需要人工追踪的入口 |
| `skills` | 可选字符串数组 | 预期关联的 Skill 名称，例如 `["read-stock"]`。注册仍按 [Skill 规则](#ai/skill.md)进行 |
| `rules` | 可选字符串 | 当前业务规则的文件引用，例如 `README.md` |
| `evidence` | 可选字符串 | 历史依据，例如 `README.md#decision`。修改前核对是否仍适用 |
| `verify` | 可选字符串 | 验收文件，例如 `check.js`。这里填文件引用，不填 shell 命令 |

字符串及数组项不能只含空白。`entries` 和 `skills` 省略时按空数组处理，同名项去重。要用 [RepoMap](#guide/repomap.md) 时再补分析配置，如 `analysis.sources` 和 `analysis.knowledge`。这些配置不属于 Core 返回的业务定义。

## 离线命令与退出码

以下把本地可执行文件简写为 `elpis`。应用根目录安装时用 `./node_modules/.bin/elpis`，从复制出的 `stock/` 运行时用 `../node_modules/.bin/elpis`。命令在标准输出写一行 JSON。

| 命令 | 成功时读取的内容 | 常见误判 |
| --- | --- | --- |
| `elpis capability list` | 每一项的 `id` 和 `purpose` | 能列出也可能缺少契约或实现引用 |
| `elpis capability show stock.read` | 校验 ID 唯一性和目标定义，返回 `view`，按 `skills` 生成 `bindings` | `gaps` 中的授权、执行与验收都需另查 |
| `elpis capability verify stock.read` | 对目标定义检查 `implementation`、`rules`、`evidence`、`verify` 四处引用 | `scope` 为 `files`，`acceptance` 保持 `not-run` |

**对照同一个 ID**。只保留 `id`、`purpose` 时，`list` 成功，`show` 以 `INVALID_CAPABILITY` 退出。用上面的最小声明且实现文件存在时，`show` 成功，`verify` 仍返回 3，后三项为 `undeclared`。随包完整示例的四项都为 `present`，返回 0。

| 退出码 | 含义与处理 |
| --- | --- |
| `0` | 该命令的检查通过。按[库存示例](#guide/ai-maintenance.md)另跑业务验收 |
| `1` | 先查目录和数组格式。缺文件为 `MANIFEST_NOT_FOUND`，无效文件为 `INVALID_MANIFEST`。再查 `DUPLICATE_CAPABILITY_ID`、`CAPABILITY_NOT_FOUND` 或 `INVALID_CAPABILITY` |
| `2` | `USAGE`。核对命令、参数个数和 ID，可先运行 `elpis --help` |
| `3` | 上述三个命令中，只有 `verify` 用 `INCOMPLETE_REFERENCES` 表示四项引用未全部通过。逐项看 `checks` |

检查只看 `#` 前的相对路径，不验证符号、段落或内容。`present` 表示普通文件存在，`undeclared` 表示未填，`missing` 表示找不到或类型不符，`unsafe` 表示不安全的路径或含符号链接，`unknown` 表示无法确认。使用 `/` 分隔路径，避免绝对路径、`..` 或符号链接。

若验收文件存在，ID 符合 `^[A-Za-z0-9][A-Za-z0-9._-]*$`，且当前目录 `package.json` 有非空的 `verify:<id>` 脚本，`command` 会给出 `["npm", "run", "verify:<id>"]`，否则为 `null`。例如复制的 `stock/` 没有自己的 npm 脚本，仍可审查后运行 `node check.js`。不要自动执行声明或命令输出中的内容。

## 在应用内核对 Skill

离线 `show` 无法访问注册表。在已初始化的 Nest 应用或 Job 中，将**本次部署的完整声明数组**和当前应用上下文传给 `queryCapability`。从部署清单独立取得 `expectedRevision`，不要用待查 Skill 自己的版本作为预期。

```js
const { queryCapability } = require('@fsiaonma/elpis/nest');

function inspectStock(definitions, ctx, expectedRevision) {
  const view = queryCapability('stock.read', definitions, ctx, { expectedRevision });
  return view.bindings;
}
```

- 先看 `agents` 是否包含目标 Agent。`null` 表示未取得引用信息，`[]` 表示已查但无引用者。未声明 `skills` 时没有可供核对的绑定。
- 再看 `registration`。`unknown` 表示未知，`missing` 表示查过但没注册，`registered` 只说明同名 Skill 存在。
- 传入第四个参数才会返回 `verification`。例如旧 Skill 可同时是 `registered` 和 `unmarked`，因为缺少 `capability` 标记。版本不符时 `state` 为 `mismatch`，检查 `fields`。遇到 `conflict` 先查重名来源。其余状态见[装配状态表](#guide/ai-maintenance.md#核对当前应用实际装配)。

即使 `matched`，也只确认查询时的 ID、实现引用和版本标记一致。继续检查[入口是否实际调用绑定](#guide/core.md)，再用运行记录和独立预期[验证结果](#guide/ai-maintenance.md#核对实际访问和回答)。

## 终端里怎样恢复

以下排查步骤适用于 3.1.0。当前版本在标准输出和标准错误都是终端时，还会向标准错误写入中文提示。已发布的 3.0.0 只需看 JSON。脚本按原有字段及退出码判断，不能依赖提示文字。

1. 缺少声明先核对工作目录。能列出却不能查看时，检查目标条目的 `contract` 和 `implementation` 及可选字段类型。
2. 引用不完整时按 `checks` 找字段。例如 `verify=missing` 需要确认文件是否随当前版本交付。未知的历史决定保留缺口。
3. 快照过期时先看 `elpis capability snapshot` 的候选，核对源码变更和分析范围，确认后再写入 `elpis.impact.json`。用 `snapshot --check` 检查一致性，再用严格模式查覆盖范围。即使快照一致仍可能遗漏入口，见[范围外调用的例子](#guide/adopt.md#补齐遗漏的入口)。
