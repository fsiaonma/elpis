# Contributing to Elpis · 参与贡献

We welcome issues and patches in English or Chinese. For possible security problems, use [private reporting](SECURITY.md) before sharing details. 使用中文或英文均可。可能涉及安全的问题请先[私下联系](SECURITY.md)。

## Reproduce a problem · 先复现

[Search existing reports](https://github.com/fsiaonma/elpis/issues) by message and version. In a fresh directory, follow the [quick start](docs/guide/quick-start.md) or run the inventory example from the [README](README.md). Capture the following from the application root.

```sh
node -v
npm -v
npm ls @fsiaonma/elpis --depth=0
```

从[问题表单](https://github.com/fsiaonma/elpis/issues/new/choose)选择错误或建议。标出包版本或源码提交、操作系统、从空目录开始的步骤、预期与实际结果。提供最小的合成数据，移除用户信息、请求凭据、私有路径和 Trace 原文。若问题只在已部署版本出现，请说明差异。提建议时也请说明当前绕行方法及代价。

## Work on the framework · 修改框架

Use a branch of your fork, Node 22.22.3+ on 22.x or 24.15.0+ on 24.x, and npm on macOS, Linux or WSL. Work in the repository root. Read [AGENTS.md](AGENTS.md) and the [design records](sdd/README.md). Keep one change per PR.

```sh
npm ci
npm run build
_ENV=local node_modules/.bin/mocha test/release/quick-start.test.js
npm test
npm run lint
```

用相关测试文件替换示例路径。先写能重现问题的测试并确认失败。测试读取 dist，每次改动 TypeScript 后重新构建，再跑专项、全量和 Lint。普通回归使用隔离的临时应用，需要本机回环端口。请勿依赖同级仓库、生产数据或模型密钥。

- **Docs** — Run `npm run docs:build`, review and commit the generated files. Rerun the build and verify `git diff --exit-code -- docs` against the staged result.
- **Quick start** — Review the guide and scripts first. With access to npm, Chrome installed and ports 8080 and 9002 free, run `npm run verify:quick-start`. The negative control `npm run verify:quick-start -- --missing-page` must exit 1 with HTTP 500 and a missing `entry.project-list.tpl`. Check cleanup. A download error is inconclusive.
- **Package** — Run `npm run verify:content` and the [local packaging check](sdd/part5-ai-engineering/dx/dx-22.md). Keep release credentials and deployments out of PRs.

## Send a pull request · 提交变更

Include the original failure, the smallest change, the exact checks you ran, failures or skips, compatibility effects and rollback. For a public change, update both README languages or the relevant guides. Link the issue if one exists. Describe how you verified any AI-generated changes.

按 [PR 模板](.github/pull_request_template.md)说明改动和证据。接口变更需说明现有应用的迁移方式。不要把本地结果写成已发布，也不要在公开讨论中附上安全问题细节。
