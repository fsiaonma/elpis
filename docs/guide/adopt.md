# 已有项目渐进接入

一个购物车调用价格函数，另有一份独立脚本也在使用它。你想知道改价格字段会影响谁。先保留原服务和测试，只把 Elpis 当作开发工具。不需要切换 Web 框架、安装数据库或接入模型。

## 交给编程助手

```text
先只读确认一项已有操作、实现、主动调用者、测试和授权范围。指出哪些目录不会被分析。获得改动授权后只加开发依赖和声明，先检查候选再保存，不能替我决定业务规则。最后跑原测试，列出未覆盖项与撤销方法。
```

## 保留原业务

已有项目直接选一项操作，记录原测试结果。若要从零复现，在 Node.js 22.12+ 的空目录运行 `npm init -y` 和 `mkdir src legacy`，创建下面四个普通文件。

`src/price.js`

```js
exports.read = () => ({ cents: 250 });
```

`src/cart.js`

```js
const { read } = require('./price');
exports.total = n => read().cents * n;
```

`legacy/outside.js`

```js
const { read } = require('../src/price');
exports.label = () => read().cents + ' 分';
```

`verify.js`

```js
const assert = require('node:assert/strict');
assert.equal(require('./src/cart').total(2), 500);
assert.equal(require('./legacy/outside').label(), '250 分');
console.log('price OK');
```

先运行 `node verify.js`，看到 `price OK` 再继续。以上文件没有引用 Elpis。

## 只登记一项能力

在本例根目录运行 `npm install -D --save-exact @fsiaonma/elpis@3.0.0`。新增两个文件。若已有声明数组，检查 ID 后合并条目，保留其他内容。

`rules.md`

```md
商品单价以分为单位。合成示例的单价是 250 分。
```

`elpis.capabilities.json`

```json
[
  {
    "id": "price.read",
    "purpose": "读取商品单价",
    "contract": "无参数 → { cents }",
    "implementation": "src/price.js#read",
    "entries": ["src/cart.js", "legacy/outside.js"],
    "rules": "rules.md",
    "verify": "verify.js",
    "analysis": { "sources": ["src"] }
  }
]
```

```sh
./node_modules/.bin/elpis capability list
./node_modules/.bin/elpis capability show price.read
./node_modules/.bin/elpis capability verify price.read
```

本例没有历史决策，故意留空 `evidence`。最后一条退出 3 并标出 `undeclared`。按[核验参考](#guide/capability-reference.md)核对现有引用，缺少的依据留待确认。不要为消掉提示虚构记录。

## 划定影响范围

在全新练习目录运行 `./node_modules/.bin/elpis capability snapshot > candidate.json`。先查看候选。`imports` 应仅列出 `src/cart.js`。声明里列出 `legacy/outside.js` 并不会扩展 `sources`，原测试证明它也在读取价格。

仅在核实候选且没有已有快照时，运行 `cp -n candidate.json elpis.impact.json`。再创建一份报表。

`src/report.js`

```js
const { read } = require('./price');
exports.report = () => read().cents;
```

```sh
./node_modules/.bin/elpis capability impact price.read
./node_modules/.bin/elpis capability impact price.read --strict
```

快速检查仍可显示 `matched`，严格重扫应显示 `stale` 并退出 3。生成另一份候选，检查是否新增 `src/report.js`，人工确认 `legacy/outside.js`，再决定是否更新。若需要覆盖其他业务目录，在[分析范围](#guide/repomap.md)中显式加入，避免把依赖和生成目录纳入分析。

```sh
./node_modules/.bin/elpis capability snapshot > next.json
node verify.js
node -e "require('node:assert/strict').equal(require('./src/report').report(), 250)"
```

先检查差异，再在练习副本中执行 `cp next.json elpis.impact.json`，运行 `./node_modules/.bin/elpis capability snapshot --check` 应显示 `matched`。再次严格重扫，预期却是 `unavailable` 和退出码 3。`coverage.scan.uncoveredEntries` 为 1，表明有一个声明入口还没覆盖。

## 补齐遗漏的入口

把 `analysis.sources` 改为 `["src", "legacy"]`，重新运行 `./node_modules/.bin/elpis capability snapshot > expanded.json`。确认候选包含购物车、报表和 `legacy/outside.js` 三个调用方。核实后在练习副本中执行 `cp expanded.json elpis.impact.json`，严格重扫才恢复 `matched`。原测试仍输出 `price OK`。真实变更还要补报表业务测试，审查动态调用并确认授权。只需要离线分析时到此为止。

撤销时按版本差异仅撤回新增的声明、快照和练习文件，若工具仅为本次引入再执行 `npm uninstall -D @fsiaonma/elpis`。保留原有依赖和其他人的更改，重跑原测试。
