# V3-23 · Elpis 3.0.0 本地合并与正式标签

[任务板](tasks.md) · [初验登记](v3-23-results.json) · [发布前复核](v3-23-final.md) · [合并实测](v3-23-merge-results.json)

**2026-12-29 · 本地交付验收通过，npm 待发布。** 本轮授权限于本地合并、标记及复验。未推送、发布、部署或访问同级项目。保留两份既有审查报告及其当时的决定。

## Git 与正式归档

| 对象 | 本轮结果 |
| --- | --- |
| 原 main | `a7001bf5408e86b10b7d7e7b67023e209cbd1447`，独有 2 笔 |
| 版本分支 | `refs/heads/v3.0.0` 保留在 `d7238403542c84b84b5d88ff77b085d654c00886`，独有 80 笔 |
| 合并 | `232a43dba2b5f87fc7d9d0f42213e384a8b94cf3`，两个父提交依次为上述提交 |
| 正式标签 | 本地附注标签 `refs/tags/v3.0.0`，目标为合并后仅补充本轮 SDD 记录的 main 提交，附注登记归档完整性 |
| 唯一交付物 | `outputs/verification/v3-23/fsiaonma-elpis-3.0.0.tgz`，518 个文件，663727 字节 |

以合并前已登记的完整性作为独立预期。原文件、空应用 vendor 副本、两次干净构建的压缩包逐字节相同。源码锁、空应用锁、旧 405 日志及原始登记均通过核对。无须更换归档。

```text
sha512-NhUyRGwgxxNjacjYIQH9z+yP+zODzCkn1PReWbopBBJdcNjjNwlu9ZdAAY+CK8jCPxHSY+dIcbQSvOHqaGV8iw==
```

## 合并审查

预检与实际合并都只在以下两处产生冲突。

- `docs/index.html` 的脚本版本号。核对 `docs/app.js` 仅将 3.0 的 AI Radar 图标替换为原 main 的实现。重建 41 页站点，入口只改为 `app.js?v=3.0.0-b5543392e2c2`，3.0.0 待发布提示和 2.2.0 稳定安装说明保留。
- `sdd/README.md` 的旧专项入口。合并历史链接并标明停止维护。[原六份记录](../../part4-harness/integration/acceptance.md)与原 main 逐字节一致。框架按单项目交付，不重启多仓流程。

相对版本分支，SDD 之外仅上述两个站点文件有差异。框架、公开入口、测试、依赖、锁和随包说明均未改动。版本分支和标签同名，后续使用完整引用，避免以缩写解析到错误对象。

## 合并后验收

macOS 26.5.1 arm64，npm 10.9.4。由合并提交分别导出两份无同级项目的源码，均用 Node 24.24.0 严格离线安装 767 个依赖，再按目标环境构建和测试。各空应用严格安装 310 个包。各组测试有重叠。

| 复验项目 | Node 22.22.0 | Node 24.24.0 |
| --- | --- | --- |
| 构建、lint、文档重建、依赖树、影响快照、严格重扫与打包比对 | 通过 | 通过 |
| 项目查询、定向回归、离线审计脚本 | 19、126、5 通过 | 19、126、5 通过 |
| 全量最终通过 / 失败 / 跳过 | 402 / 0 / 0 | 402 / 0 / 0 |
| 生产安装、固定模型库存验收 | 通过 | 通过 |
| 安装后 AI 回归、来源核对、合成反例 | 39/39、25/25、3/3 | 39/39、25/25、3/3 |
| HTTP 与 SSE 直连、Nginx 代理 | 各 100 轮 | 各 100 轮 |
| 临时 MySQL 与内置 Docker Sandbox | 通过、5/5 | 通过、5/5 |
| 原锁回退、同线程续写、新旧备份恢复 | 通过 | 通过 |

每轮来源核对启动独立进程，19 项全部通过，核对回环两端端口、实例标记、HTTP 201、权限拒绝与零业务读取。错实例 201、错实例 405、同实例 405 均被原断言拦截。历史 405 未重现，原始根因仍未知。代理与直连每版每条路径各有 600 次成功、203 次预期拒绝、500 次保存和 2 次取消。

临时 MySQL 9.6.0 提交、回滚、拒绝 DDL、关闭后会话为零。内置 Sandbox 使用已核验本机镜像，拒绝、成功、非零退出、输出超限与超时均符合预期，本轮容器无残留。2.2.0 恢复后可续写。旧、新快照分别恢复到空目录，历史记录保持原字节，未归属 Trace 的 HTTP 业务码为 40401。

离线 Chrome 使用本机缓存的 Marked，在 1440、390、320 三种宽度校验首页、快速开始、升级、工程基准及更新日志。15 组通过，图标、脚本版本、待发布提示与首页安装指引符合预期，无整页横向溢出。没有验证远端站点或 CDN。

### 首轮失败与复核

Node 24 首轮全量 400 通过、2 失败，均为 T07 合成夹具的离线试装。恢复脚本首次安装前返回 `spawnSync npm ENOENT`。[隔离环境](../../../scripts/compat/verify.js#L31)从 `process.execPath` 的实际目录构造 PATH。最初 Node 符号链接指向仅有 node 的目录，临时目录旁的 npm 在子进程不可见。

对照验证同一二进制的链接路径找不到 npm。将校验相同的 Node 二进制复制到与 npm 10.9.4 相同的临时 bin 目录后，隔离进程可访问两者。没有改变隔离策略、断言或产品代码。单跑 `_ENV=local node_modules/.bin/mocha test/compat/upgrade.test.js` 通过 11 项。重新构建、全量、试装与恢复均通过。两次结果分别留档。

### 验证边界

沿用[初验命令](v3-23.md#本机复验)和[最后复核命令](v3-23-final.md#本地复核入口)，从合并提交导出，代理轮次为 100。以 `cmp` 比较 `npm pack --offline` 产物与登记包。两份生产锁仅离线重放上轮 npm 响应及 OSV 快照，结果一致，无新增外发。保留 18 个开发工具公告，其中高等级 8 个。未重复测试最低 Node 版本、外部业务应用、付费模型、远端和 npm 发布后安装。发布前仍需检查公告时效与原包完整性。

### 标签核验

在本轮 main 交付点执行。以后 main 前进时使用标签指向的交付提交核对。附注标签对象与其指向的提交具有不同 ID。本机追加证据存放于 `outputs/verification/v3-23/local-tag/`，不进入发布包。

```sh
set -e
tag=refs/tags/v3.0.0
merge=232a43dba2b5f87fc7d9d0f42213e384a8b94cf3
test "$(git cat-file -t "$tag")" = tag
target=$(git rev-parse "$tag^{commit}")
test "$target" = "$(git rev-parse refs/heads/main)"
test "$(git rev-parse "$target^")" = "$merge"
git merge-base --is-ancestor d7238403542c84b84b5d88ff77b085d654c00886 "$target"
git diff --exit-code "$merge" "$target" -- . ':(exclude)sdd'
git diff --check "$merge" "$target"
(cd outputs/verification/v3-23 && shasum -a 512 -c SHA512SUMS)
git cat-file -p "$tag"
```

实际 npm 发布、远端分支与标签推送、站点部署各自等待授权。不得用同版本的其他打包结果代替已验文件。
