Elpis 3.0.0 brings business declarations, change analysis and execution checks into a single npm package. Connect an HTTP endpoint and a Skill to the same authorization and field selection rules. Existing applications can start with the offline CLI.

### Try it without an API key

Use Node.js 22.12+ in an empty directory on macOS, Linux or WSL.

```sh
npm init -y
npm install --save-exact @fsiaonma/elpis@3.0.0
cp -R node_modules/@fsiaonma/elpis/examples/stock ./stock
cd stock
node check.js
node agent.js
```

Look for `stock.read OK` and `answer-mismatch -> passed (fixed)`. A fixed local model calls a real Skill with synthetic inventory. The first answer omits the quantity even though the query succeeded.

### 升级前核对

普通服务和 Agent 可以复用同一套对象授权与返回字段规则。已有应用可以先做离线分析。生产环境接入内置 AI HTTP 前，请明确身份来源、动作权限和回答筛选。单独核对存储和回退。内置沙箱的实际执行需要本机 Docker，库存练习无需启动容器。

[Install from npm](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.0.0) · [Upgrade and rollback](https://github.com/fsiaonma/elpis/blob/v3.0.0/docs/guide/upgrade-3.0.md) · [Inventory walkthrough](https://github.com/fsiaonma/elpis/blob/v3.0.0/docs/guide/ai-maintenance.md) · [Compare versions](https://github.com/fsiaonma/elpis/compare/v2.2.0...v3.0.0)
