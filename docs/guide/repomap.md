# RepoMap · 改动前找出受影响的调用方

你想调整库存接口。上次存下来的调用关系里只有一个 Skill，但同事昨天加了一份报表。原来记录的文件都没改，旧清单还能直接用吗？

## 改字段前，先确认旧清单是否还管用

[Context](#guide/context.md) 能解释字段用途。RepoMap 再用声明中的源码范围检查静态引用，适合在修改契约、移动文件或审查合并前运行。不需要启动业务服务。

## 交给编程助手

```text
先只读检查 stock.read 的声明范围与快照。使用严格重扫，报告 coverage 的 sources、缺口和 impact.state。列出需人工追踪的入口。若快照过期，只给候选差异，不替换基线。
```

重扫完成且结果匹配后才引用已覆盖的位置。没有快照时先生成候选，复核后再保存。

[查字段与排错](#guide/maintenance-reference.md#repomap)

## 建立一份可核对的基线

在[刚复制的库存示例](#guide/ai-maintenance.md#从库存例子开始)里执行。已按[实践指南](#guide/ai-maintenance.md#变更前查影响)建立快照的读者可直接跳到下一节。

```sh
../node_modules/.bin/elpis capability snapshot > candidate.json
cat candidate.json
```

确认 `items` 中的 `stock.read` 引用了 `src/stock.skill.js`，并核对两处规则和测试依据。第一份快照只包含选定目录的静态分析结果。确认无误后在这个空白示例中保存，不要覆盖业务项目的现有快照。

```sh
cp candidate.json elpis.impact.json
../node_modules/.bin/elpis capability snapshot --check
../node_modules/.bin/elpis capability impact stock.read --strict
```

`impact.imports` 应列出 `src/stock.skill.js → src/stock.js`。`coverage.scan.sources` 只有 `src`，所以根目录的 `check.js` 虽然也调用库存服务，仍需单独核对。

## 增加一个原记录里没有的调用方

下面只在样例的 `src` 下创建一个文件，若已有同名文件会拒绝覆盖。无需执行新增文件。练习[让编程助手分析已有变更](#guide/collaboration.md#分析已有变更)时，先执行第一行就停下，保留旧快照，把后两条命令交给助手核对。

```sh
node -e "require('node:fs').writeFileSync('src/report.js',\"const { stock } = require('./stock');\n\",{flag:'wx'})"
../node_modules/.bin/elpis capability impact stock.read
../node_modules/.bin/elpis capability impact stock.read --strict
```

| 检查方式 | `coverage.recorded` | `coverage.rescan` | `impact.state` | 退出码 |
| --- | --- | --- | --- | --- |
| 核对已记录文件 | `matched` | `not-run` | `matched` | 0 |
| 按声明范围严格重扫 | `matched` | `completed` | `stale` | 3 |

**最后一条命令应当失败。** 严格扫描找到了两处直接引用，原快照只有一处。框架隐藏过期的位置，避免编程助手依据不完整的列表修改代码。

## 审查新引用，再恢复通过

```sh
../node_modules/.bin/elpis capability snapshot > next.json
cat next.json
```

确认 `src/report.js`、`src/stock.skill.js` 都出现了。检查报表是否沿用原来的权限与字段范围。这里只演示静态引用，实际业务还要补报表测试。审核完成后，在样例中替换基线。

```sh
cp next.json elpis.impact.json
../node_modules/.bin/elpis capability snapshot --check
../node_modules/.bin/elpis capability impact stock.read --strict
```

最后两条应恢复 `matched`。真实项目提交快照时一并提交相关代码、规则与测试，让审阅者看清为什么引用变了。

## 如何判断覆盖范围

- 查看 `coverage.scan` 和 `coverage.limits`。动态加载、无法解析的相对导入和未覆盖的声明入口需要复核。别名、间接调用、范围外文件和运行时注册另查。
- 只改一项业务时用 `impact <id> --strict`，全量比对用 `snapshot --check`。生产 HTTP 请求中避免同步扫描代码库。
- 找到引用后，继续用 [Context](#guide/context.md) 核对业务依据，用 [Observe](#guide/observe.md) 核实运行时绑定。
