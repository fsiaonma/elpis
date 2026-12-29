# 用 Elpis 开发应用

先核对包名 `@fsiaonma/elpis`、[源仓库](https://github.com/fsiaonma/elpis) 和 `package-lock.json` 中的版本、来源、完整性。用安装目录内的 package.json 与锁比对。若同名、来源不明或版本不符，先解决依赖来源。主分支可能领先正式包。Node.js ≥ 22.12，npm ≥ 9，以下命令面向 macOS、Linux 和 WSL。

## 从一条需求开始

> 请使用 Elpis 帮我开发一个员工管理系统，支持员工增删改查、部门管理和权限控制。

把需求发给空目录里的编程助手。若助手找不到项目，附上本文件或[快速开始](https://fsiaonma.github.io/elpis/#guide/quick-start.md)。记录额外指导。安装已核验的包后可离线阅读以下相对路径。缺文件时使用对应发布版本的指南，离线缓存不足时报告缺口，勿混入另一个版本。

- **仅 Web**。按 [quick-start](docs/guide/quick-start.md) 建页面、签名请求与 Nest 模块。显式使用 `aiRuntime: false`。按 [CRUD](docs/guide/crud.md) 逐步换成实际业务，补应用授权与持久化。
- **有应用 Agent**。先用 [离线 Agent](docs/guide/first-agent.md) 和 [库存示例](examples/stock/README.md) 验证真实分派。把服务端授权与允许返回的字段放在共用业务入口。内置 AI HTTP 在应用配置 `ai.access`。固定模型只用于机制验证。
- **已有项目**。保留现有指令，按 [助手接入](docs/guide/assistant.md) 合并项目约定。出现 `MANIFEST_NOT_FOUND` 时检查应用根目录。没有声明时先按[能力参考](docs/guide/capability-reference.md)登记一项真实业务，再按[维护指南](docs/guide/ai-maintenance.md)分析影响和复验。

## 候选包附带的起步模板

先在一个临时工具目录安装已审核的候选归档，或在包含本文件的源码目录操作。仅当本包包含 `starter/start.cjs` 时使用。已发布的 3.0.0 没有该文件。以下以已安装目录为例，`agent` 可代替 `web` 生成无密钥的离线 Job。

```sh
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-app
node node_modules/@fsiaonma/elpis/starter/start.cjs web my-app --write
cd my-app
```

第一条只列出文件。第二条只在当前目录创建一个全新子目录，遇冲突停止。检查生成的 AGENTS.md 和 package.json。模板默认固定包清单版本。**本地试装时**，先将生成的依赖改为已审核的同一份归档（例如 `file:../candidate.tgz`），避免装到同号正式包。随后执行 `npm install`，保留锁文件，按项目指令验收。模板不会安装依赖、覆盖旧项目或自动部署。中断后保留现场，检查未完成目录，改用新名称重试。

需要 Codex 发现开发 Skill 时，检查 [SKILL.md](skills/elpis-dev/SKILL.md) 后在项目自己的 `.agents/skills/elpis-dev/` 放入该文件。先确认目录和上级路径均由自己控制，无冲突或符号链接。升级时比对来源与本地修改，仅替换已确认的副本。卸载时只移除本次放置的副本。重开会话核对发现结果，或显式使用 `$elpis-dev`。其他助手可直接阅读本文。开发 Skill 不要放入应用的 dist/skills。
