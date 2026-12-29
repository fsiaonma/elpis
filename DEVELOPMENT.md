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

## 敏感应用怎样保留执行证据

仅在确认候选归档支持摘要且允许留存时，在服务端将 ai.store.trace 设为 { mode: 'summary', path: '.elpis/audit' }。正式 3.0.0 会忽略新选项，可能保存原文。升级和回退前先隔离数据，使用虚构内容检查实际文件。不要让空存储代替验收。

授权操作者先核对同一 runId 的 TraceService.flush 和 load，检查 summary.execution、observeCapabilityRun 返回的能力版本和执行结果。用受信访问记录核对对象和次数，另查本次响应与独立预期。摘要只保留执行元数据，HTTP 不提供回读。存储期限、目录权限、Memory 与日志由应用分别管理。

## 在应用目录启用 Codex Skills

[创建项目](skills/elpis-dev/SKILL.md) · [运行核查](skills/elpis-observe/SKILL.md) · [权限检查](skills/elpis-security/SKILL.md) · [质量回归](skills/elpis-eval/SKILL.md)

3.1.0 预览提供四个可选 Skill，3.0.0 正式包不含这些文件。先审阅指令和脚本。若已在应用安装同一份候选归档，请从应用根目录运行第一条命令预览，确认后再运行第二条。若仅有源码，用源码中 starter/skills.cjs 的绝对路径替换脚本路径。

```sh
node node_modules/@fsiaonma/elpis/starter/skills.cjs
node node_modules/@fsiaonma/elpis/starter/skills.cjs --write
```

只在自己控制的目录内操作，期间不要并发改动安装目录。脚本不联网，不写全局配置。目标是当前项目的 .agents/skills。已有相同内容会跳过，不同内容或链接会停止。安装中断后检查现场再试。只需其中一项时，手动复制相应目录。升级前比对并保留本地改动，卸载时只移除自己安装的副本。

重开 Codex 会话，用 $elpis-dev、$elpis-observe、$elpis-security 或 $elpis-eval 选择任务。未发现时可附上对应文件。不要把开发指令放入应用的 dist/skills。见[项目用法](docs/guide/assistant.md)。
