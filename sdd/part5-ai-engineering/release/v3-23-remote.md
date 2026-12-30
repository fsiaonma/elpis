# V3-23 · Elpis 3.0.0 远端交付验收

> 本文记录 npm 发布前的 Git 交付时点。后续已完成[正式发布和回装](v3-23-npm.md)。

[本地合并](v3-23-merge.md) · [归档登记](v3-23-results.json) · [远端实测](v3-23-remote-results.json) · [任务板](tasks.md)

**2026-12-29，GitHub 远端交付通过，npm 尚未发布。** 只推送既有 main 和附注标签。交付后生成的 SDD 记录单独保存在本地 main。远端交付点与正式标签仍一致，未移动标签。框架、依赖、锁与正式包均未修改。

## 远端身份

| 对象 | 结果 |
| --- | --- |
| [origin](https://github.com/fsiaonma/elpis) | 读取、写入地址均为 `git@github.com:fsiaonma/elpis.git` |
| 推送前 main | `a7001bf5408e86b10b7d7e7b67023e209cbd1447`，可快进，远端无同名分支和标签 |
| [交付提交](https://github.com/fsiaonma/elpis/commit/8f68df072d04f851d6a6269cdeb856368f2e8fcd) | `8f68df072d04f851d6a6269cdeb856368f2e8fcd`，main 快进 82 笔 |
| [正式标签](https://github.com/fsiaonma/elpis/tree/v3.0.0) | `refs/tags/v3.0.0`，附注对象 `0b9d86b82aa16efc4b2dc68cdc1c1d0ad13bf155` |
| 标签解引用 | 与远端 main 同一提交，树 `eca40e49df3ffc0dabae60b4f2871e0486c4d482` |
| 开发分支 | `refs/heads/v3.0.0` 仍仅在本地，远端未创建 |

使用 `git push --dry-run --atomic` 预演，再用完整引用原子推送，关闭自动跟随标签和子模块递归，不强推。两次报告的变更均只有 main 快进和新建正式标签。推送后及 06:34:29 UTC 再查的引用完全一致。

首次完整取回传输停滞，随后在另一空裸仓先取正式提交与标签，再补齐历史，停止原停滞进程。独立仓没有共用本地对象库。确认非浅仓，`git fsck --full` 通过，交付点可达的全部对象清单与本地相同。原 main 是交付点的祖先。提交、附注对象原文、树和包外登记均与推送前匹配。

## 正式包

`@fsiaonma/elpis@3.0.0` 的原始文件保存在 `outputs/verification/v3-23/fsiaonma-elpis-3.0.0.tgz`，共 518 个文件、663727 字节。Git 推送只交付了提交和标签，未上传 npm 压缩包或另建 GitHub Release。分别从远端标签导出两份源码重建，压缩包与原归档、空应用 vendor 副本逐字节相同。附注与独立登记的完整性值一致。

```text
sha512-NhUyRGwgxxNjacjYIQH9z+yP+zODzCkn1PReWbopBBJdcNjjNwlu9ZdAAY+CK8jCPxHSY+dIcbQSvOHqaGV8iw==
```

## 回归和实际安装

macOS 26.5.1 arm64，npm 10.9.4。按锁在 Node 24.24.0 严格离线安装两份源码，各 767 个包。分别按目标 Node 执行构建、打包和测试。各空应用按原锁严格安装 310 个包，归一化已验本地包路径后两棵生产树一致。下表各组有重叠。

| 实测 | Node 22.22.0 | Node 24.24.0 |
| --- | --- | --- |
| 构建、41 页文档、lint、依赖树、快照和严格重扫 | 通过 | 通过 |
| 全量通过 / 失败 / 跳过 | 402 / 0 / 0 | 402 / 0 / 0 |
| 项目查询、定向回归、审计脚本 | 19、126、5 通过 | 19、126、5 通过 |
| 生产安装、库存样例、固定模型与 Trace | 通过 | 通过 |
| HTTP、SSE 直连与 Nginx 1.29.0 代理 | 各 100 轮 | 各 100 轮 |
| 临时 MySQL 9.6.0 与内置 Docker Sandbox | 通过、5/5 | 通过、5/5 |
| 2.2.0 原锁回退、同线程续写与新旧备份恢复 | 通过 | 通过 |

每版每条路径 600 次成功、203 次预期拒绝、500 次保存、2 次取消，HTTP 状态仅 200、201。数据库提交、回滚、拒绝 DDL、关闭后零会话均通过。内置 Sandbox 使用本机已核验镜像，拒绝、正常、非零退出、超限、超时均符合预期，无本轮容器残留。旧版恢复与新版继续分别保留原有 Trace，未归属记录仍返回业务码 40401。

## 官网与发布边界

推送触发仓库已有的 [Deploy docs](https://github.com/fsiaonma/elpis/actions/runs/52463938023)，提交匹配，06:23:54 UTC 完成。GitHub CLI 查询遇到连接重置，改用公开只读接口确认成功。另从[在线官网](https://fsiaonma.github.io/elpis/)读取首页、app.js 和 docs.bundle.js，三份文件均与取回的发布提交逐字节一致。版本为 3.0.0，`ELPIS_PREVIEW` 保持 true。未手动部署，未改工作流。

仅离线重放[上轮 npm 与 OSV 结果](v3-23-final.md)，生产锁匹配仍为零，不代表刷新了在线公告。保留 18 个开发工具公告和历史 405 来源未定位记录。本轮未重新执行最低 Node 边界、真实付费模型、同级业务应用或 npm 发布后下载。实际发布仍需另行授权，发布前应核对原文件和公告时效。

## 只读复核

下列命令在本仓根目录运行，使用全新临时目录独立取证。后续 main 可能前进，届时以本次记录和标签比对交付提交。不要根据后续 main 移动正式标签。

```sh
set -e
work="$(mktemp -d)"
repo="$work/remote.git"
tag=refs/tags/v3.0.0
pin=8f68df072d04f851d6a6269cdeb856368f2e8fcd
git ls-remote origin refs/heads/main refs/heads/v3.0.0 "$tag" "$tag^{}"
git init --bare --initial-branch=main "$repo"
git -C "$repo" remote add origin "$(git remote get-url origin)"
git -C "$repo" -c fetch.fsckObjects=true fetch --no-tags --no-recurse-submodules origin refs/heads/main:refs/heads/main "${tag}:${tag}"
git -C "$repo" fsck --full --no-dangling
test "$(git -C "$repo" rev-parse "$tag")" = 0b9d86b82aa16efc4b2dc68cdc1c1d0ad13bf155
test "$(git -C "$repo" rev-parse "$tag^{commit}")" = "$pin"
git -C "$repo" merge-base --is-ancestor "$pin" refs/heads/main
git -C "$repo" cat-file -p "$tag"
git -C "$repo" archive --output="$work/source.tar" "$tag"
mkdir "$work/src"
tar -xf "$work/source.tar" -C "$work/src"
(cd outputs/verification/v3-23 && shasum -a 512 -c SHA512SUMS)
```

每个版本单独导出，在解包目录按[初验命令](v3-23.md#本机复验)先构建再回归，使用[本地合并要求](v3-23-merge.md)提供可解析的 Node 与 npm，代理参数设为 100。用 `npm pack --offline --pack-destination` 指定独立目录，然后以 `cmp` 比对原文件。本机附加日志保存在 `outputs/verification/v3-23/remote/`。
