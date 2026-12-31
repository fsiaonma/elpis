# 一份项目摘要供 HTTP 和业务 Agent 查询

[ProjectQuery](app/modules/project-query/project-query.ts) 在应用中绑定一次 `project.query`。普通入口和 [Skill](app/skills/project-query.skill.ts) 都调用这份绑定。改动可见字段时，只改 `summary` 或应用配置。每次请求仍单独授权、单独读取，两个用户之间不复用查询结果。

## 在仓库里先运行

使用本分支源码和 npm 锁文件。在 Elpis 仓库根目录运行以下命令，允许本机临时端口。测试把示例编译进临时应用，生成项目配置、登录替身和离线模型，关闭应用后删除副本。

```sh
npm run build
_ENV=local ./node_modules/.bin/mocha 'test/capability/*.test.js' -g V3-02
```

[集成测试](../../test/capability/project-query.test.js) 使用真实 Nest 模块、扫描器、编排器、步骤与文件 Trace。[复验记录](../../sdd/part5-ai-engineering/release/v3-02.md) 说明了授权失败、字段变化、模型误报和应用副本的验收边界。

## 接入 Elpis 应用

1. 使用本分支构建的包。把 [project-query 模块](app/modules/project-query/project-query.module.ts) 和 [服务](app/modules/project-query/project-query.ts) 一起放入应用的 `app/modules/project-query/`，按原有流程编译到 `dist/modules/`。把[公开声明](../../elpis.capabilities.json)中的 `project.query` 合入应用根目录的同名数组文件，更新本地路径，部署时带上该文件。模块在启动时用 `loadCapabilityDefinition` 读取该条声明，依赖服务端已有的 `ProjectService`。如果只提供普通查询，到第 2 步即可，此时可删除声明中的 `skills`。
2. 继续使用应用的请求签名和登录机制。登录守卫在服务端设置 `request.userId`，应用在配置中提供 `projectQuery.canRead`。每个项目键必须在应用的授权范围内唯一。调用 `GET /api/project-summary?proj_key=demo`，检查返回的 `success` 和 `data`。旧 `GET /api/project` 和列表仍走原逻辑，需单独控制访问。
3. 如果需要业务 Agent，按相同目录加入 [Skill](app/skills/project-query.skill.ts) 和 [Agent](app/agents/project-assistant.agent.ts)。已有同名实现时先核对调用方，保留一份注册。服务端鉴权完成后再创建本次运行上下文。

以下为本地测试配置。实际应用把示例判断换成已有权限服务或规则，允许返回 Promise。只有明确返回 `true` 才允许读取。

```js
// 合入应用现有的 config/config.default.js
module.exports.projectQuery = {
  canRead: (userId, projKey) => userId === 'member' && projKey === 'demo',
  includeHomePage: false,
};
```

服务端示例中，`app` 是启动后的 Nest 应用，`request.userId` 由守卫提供。可用相同选项调用 `streamRun`。

```ts
import { LangGraphOrchestratorService, queryCapability } from '@fsiaonma/elpis/nest';
import { ProjectQuery } from './app/modules/project-query/project-query.module';

const query = app.get(ProjectQuery);
const view = queryCapability('project.query', [query.capability.definition], app);
const result = await app.get(LangGraphOrchestratorService).run(
  'project-assistant', '查询 demo 的项目摘要',
  { context: query.agentContext(request.userId) },
);
```

`view` 只反映声明和当前注册。检查 `result.steps` 中 `project-query` 的结果和错误，按预期字段断言。通用 Agent HTTP 入口不提供上述上下文，直接提交用户 ID 或伪造 `context` 无法授予查询权限。替换旧 Skill 时，需同时接入经认证的服务端调用方。

## 可见范围

- 默认只选取存在的 `key`、`modelKey`、`name`、`desc` 字符串。`includeHomePage: true` 另允许 `homePage`。返回的项目键必须与获准的键一致。仅对这份受信的小型摘要关闭 Skill 回填压缩。应用须限制字符串的内容和长度，避免把凭据、内部链接或长文放在公开字段中。
- 仅向可信的服务端代码提供运行上下文。审查同一运行中其他 Skill、工具和委派对象的权限。不要把客户端请求体并入上下文，不要跨用户共享会话或 Trace。模型输入与历史消息仍沿用既有记录规则。
- 示例使用服务端应用上下文。纯 Job 默认不装配项目模块。迁移时把声明中的实现和验证引用改成应用实际路径，按应用的字段、授权和数据补充独立断言。

## 核对应用声明

在框架仓库运行 `node dist/cli.js capability show project.query` 查看规则和历史证据，再运行 `node dist/cli.js capability verify project.query` 核对本地文件。确认当前仓库可信后，单独执行 `npm run verify:project.query`，它会编译临时应用并复验两条查询路径。迁入其他项目时需在该应用的 `package.json` 中将同名脚本绑定到自己的测试。参见 [CLI 使用和结果判读](../../sdd/part5-ai-engineering/release/v3-03.md)。
