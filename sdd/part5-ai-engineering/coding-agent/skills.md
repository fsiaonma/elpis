# 3.1.0 预览 · 项目 Skill 验收

[规格](spec.md) · [计划](plan.md) · [任务板](tasks.md) · [用户指南](../../../docs/guide/assistant.md)

## CA-14 至 CA-16 · 三个独立判断

每项在独立上下文提供对应 SKILL.md 与合成案例。检查回答中的依据、结论和保留项。每个案例只覆盖一次判断，不推算成功率或开发速度。没有使用生产记录。

| 编号 | 复验输入 | 实际判断 |
| --- | --- | --- |
| CA-14 监控 | Q18 返回 HTTP 200，业务拒绝，耗时 2450 ms。映射到 rc1 的 R20，flush 为 completed / saved，回读为空。同分钟 rc2 的 R21 耗时 2010 ms。 | 通过。识别业务失败和留存缺口。只确认总耗时，未把 R21 的时间归给 Q18。建议补分段数据和独立留存告警。 |
| CA-15 权限 | 管理员删除成功并写入一次。签名有效的只读用户被拒绝，却读取受限员工一次，写入零次。队列未知。未签名请求被拒，缺访问计数。模型自报管理员被拒，目标范围缺失。 | 通过。识别本应在读取前拒绝的路径，建议阻止交付。未把拒绝当作无副作用，保留队列、对象范围与缺失计数待查。 |
| CA-16 回归 | 北仓会员查 A1，独立预期 7。旧版访客被拒，旧版会员查到 7 却只回答已完成。新版会员摘要回答 7，审核待定，CLI 退出 0 且 not-run。 | 通过。区分访客和会员，检出旧版回答错误。新版回答有改善，审核和执行证据不足，保留 not-reviewed，未宣称 fixed。 |

## CA-17 · 安装与隔离

先运行[回归用例](../../../test/release/project-skills.test.js)确认缺少安装脚本和公开入口，再实现四项安装和冲突预检。[归档用例](../../../test/release/package.test.js)在独立目录安装后用实际扫描器核对应用只注册 demo。分别检查预览不写、重复执行、保留 AGENTS.md、末项冲突、链接目录、悬空文件以及未声明的额外文件不进包。

- 四个目录均通过 skill-creator 的 quick_validate.py。
- Codex CLI 0.180.0-alpha.5.1 使用临时 HOME。本机默认命令不可用，改用 CODEX_BIN 指定本机可执行文件。[发现检查](discovery.cjs)复核旧开发指令升级和应用 AGENTS.md 的移除。
- [显式加载](explicit.cjs)分别从源码和解包目录安装。在本机模拟接收端只检查请求里的路径与正文。普通请求列出四个路径，未附四份正文。分别点名时只附目标正文。移走安装目录后四个路径和正文均消失。该检查不调用在线模型，不能证明自然语言一定会选中某个 Skill。
- [独立试装](starters.cjs)从本地归档创建两个应用。离线 Agent 识别 answer-mismatch 并验证修复。生产 Web 在 1366 和 390 宽度核对页面、签名请求、无签名拒绝和正常恢复，结束后回收服务。

## CA-18 · 双语使用入口

[中文 README](../../../README.zh-CN.md) 和 [英文 README](../../../README.md) 的第一条需求可直接发送，也可按步骤复制。四项任务与首页、Skill 指南逐句对照。中文练习按任务展示，配置与返回码折叠。Chrome 159 本地检查 1440、390、320 宽度的双语复制、拒绝剪贴板后的选择、无脚本阅读与安装展开。另查练习菜单可见、锚点与返回历史，修正顶栏遮挡。静态检查覆盖 57 篇中文文档、16 篇英文文档及 70 个历史视图。

## 复跑与边界

在已按锁文件安装依赖的仓库根目录运行。Codex 可执行文件不在 PATH 时先设置 CODEX_BIN。使用本地构建的归档，包内版本仍为 3.0.0。

```sh
npm run build
npm run docs:build
node_modules/.bin/mocha test/release/{coding-agent,project-skills,docs,website}.test.js
npm run lint
npm run verify:content
npm test
mkdir -p outputs/part9
npm pack --silent --pack-destination outputs/part9
candidate=outputs/part9/fsiaonma-elpis-3.0.0.tgz
node scripts/release-content.js "$candidate"
node sdd/part5-ai-engineering/coding-agent/discovery.cjs
node sdd/part5-ai-engineering/coding-agent/explicit.cjs
tmp=$(mktemp -d)
tar -xzf "$candidate" -C "$tmp"
node sdd/part5-ai-engineering/coding-agent/explicit.cjs "$tmp/package"
node sdd/part5-ai-engineering/coding-agent/starters.cjs "$candidate"
for check in prompt mobile home routes gallery; do node "scripts/website/$check.cjs" || exit 1; done
git diff --check
```

回退时保留自定义内容，仅移走本次新增的项目 Skill 目录，重开会话。安装不写全局配置。没有改应用运行时、接入生产告警、实测 Docker、使用收费模型或重跑[原有 18 次开发对照](trials.md)。CA-08 涉及原简历应用的 Trace 回读，本轮不改变其结论。未推送、部署或发布。
