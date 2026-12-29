# 3.1.0 预览 · 用 Codex 创建和接手应用

**npm 正式版仍为 3.0.0。** 已经可以在 Codex 里[描述业务需求](#guide/collaboration.md)，用 3.0 的能力声明、调用分析和运行记录维护项目。3.1.0 把建项目、写交接说明和准备第一条测试的工作放进了模板。

## 这次新增了什么

- **两个起步模板**　web 生成带签名接口的问候页面，agent 生成离线库存查询任务。两个都无需模型密钥。员工管理和简历分析仍需按需求开发。
- **随项目交接**　两个模板都生成 AGENTS.md、elpis.capabilities.json 和 check.js。新会话能从项目中查到业务规则、实现入口和验证命令。
- **四个 Codex Skill**　[创建项目、查慢请求、检查权限、验证修复](#guide/assistant.md)。按需安装，应用运行时不会加载它们。
- **保护简历隐私**　允许留存执行记录时，可以只保存调用了哪项业务、哪个版本、是否成功。摘要不保存简历和问答原文。

<details>
<summary>怎样启用和检查执行摘要？</summary>

仅适用于支持此选项的 3.1.0 候选归档。正式 3.0.0 会忽略新选项，可能写入原文。先用虚构数据验证，回退前恢复原来的隐私策略。

1. 在服务端将 ai.store.trace 设为 { mode: 'summary', path: '.elpis/audit' }。使用受限目录和固定的非敏感名称，登记业务 Skill 和版本。
2. 运行结束后，有权限的操作者按同一 runId 等待 flush 并读取 load。检查终态和 [实际分派](#guide/observe.md)。写后回读不一致会报保存失败。
3. 对照受信数据访问记录和本次回答验收。摘要不包含原文，也无法通过浏览器 Trace 接口查看。另行设置日志、记忆和文件清理期限。

</details>

## 1. 先预览文件

使用 Node.js 22.12+、npm 9+。在包含 starter/start.cjs 的 [Elpis 源码](https://github.com/fsiaonma/elpis)根目录运行。正式 3.0.0 包没有此脚本。以下两条命令只列文件，输出中的 write 应为 false。

```sh
node starter/start.cjs web my-web
node starter/start.cjs agent my-agent
```

## 2. 选一个模板创建

确认文件清单后，只运行需要的那条。目标目录必须不存在。脚本不会覆盖旧项目、安装依赖或启动服务。

### Web 问候页面

```sh
node starter/start.cjs web my-web --write
```

在 Codex 中打开 my-web。业务 ID 是 hello.read。安装后运行 npm test 检查问候函数，再按 AGENTS.md 启动。输入 Mina 后，页面和接口都应显示 Hello, Mina。无签名请求应返回业务码 445。

### 离线 Agent

```sh
node starter/start.cjs agent my-agent --write
```

在 Codex 中打开 my-agent。业务 ID 是 stock.read。安装后运行 npm test，检查无权时读取 0 次，获准时读取 1 次。第一版回答错误，修复后应出现 answer-mismatch → passed (fixed)。任务完成后自动退出。

## 3. 核对版本并安装

1. 进入刚创建的 my-web 或 my-agent，检查 package.json 和 AGENTS.md。生成的依赖版本沿用源码包版本号，目前也写作 3.0.0。
2. 默认安装会取正式包。若要复验候选包，先按[开发指南](https://github.com/fsiaonma/elpis/blob/main/DEVELOPMENT.md)把依赖指向已审核的同一份本地归档。
3. 在新应用目录运行下面的命令，保留生成的锁文件。已有项目保留原锁文件和指令，不要重新生成。

```sh
npm install
npm test
```

## 4. 在新会话接手

[配置项目 Skill](#guide/assistant.md) 后可用 $elpis-dev 接手项目。没有安装时，也可以直接发下面的需求。

```text
请先只读查看 AGENTS.md、elpis.capabilities.json 和 check.js。
指出业务入口、权限规则和测试命令。列出改动会影响的调用方，标明还无法确认的部分。
```

**验收提醒**　最初两份简历应用都把运行记录丢弃了。启用摘要后，仍需分别核对实际读了哪份简历、返回了什么、回答是否正确。缺少证据时标为未验证。[查看如何核验回答](#guide/ai-maintenance.md)。
