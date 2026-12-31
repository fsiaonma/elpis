# V3-23 · Elpis 3.0.0 正式发布与回装验收

[任务板](tasks.md) · [原包登记](v3-23-results.json) · [远端交付](v3-23-remote.md) · [发布实测](v3-23-npm-results.json)

**2026-12-29，[@fsiaonma/elpis@3.0.0](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.0.0) 已公开发布。** [npm 最新版本](https://registry.npmjs.org/@fsiaonma/elpis/latest)从 2.2.0 切换到 3.0.0。注册表时间为 06:48:02.008 UTC。发布只提交一次，使用已验文件，未重建替换、覆盖标签或修改框架与依赖。

## 用户可复核的结果

```sh
npm view @fsiaonma/elpis@3.0.0 version dist.integrity --registry=https://registry.npmjs.org/
npm view @fsiaonma/elpis@latest version --registry=https://registry.npmjs.org/
npm pack @fsiaonma/elpis@3.0.0 --registry=https://registry.npmjs.org/ --ignore-scripts
shasum -a 512 fsiaonma-elpis-3.0.0.tgz
```

在空目录执行。版本查询应得到 3.0.0，后续发布可能改变 latest。交付点为 [v3.0.0](https://github.com/fsiaonma/elpis/tree/v3.0.0)，提交 `8f68df072d04f851d6a6269cdeb856368f2e8fcd`，附注对象 `0b9d86b82aa16efc4b2dc68cdc1c1d0ad13bf155`。包共 518 个文件、663727 字节。核对[已登记的十六进制 SHA-512](v3-23-results.json)及以下 npm 完整性值。

```text
sha512-NhUyRGwgxxNjacjYIQH9z+yP+zODzCkn1PReWbopBBJdcNjjNwlu9ZdAAY+CK8jCPxHSY+dIcbQSvOHqaGV8iw==
```

[官方压缩包](https://registry.npmjs.org/@fsiaonma/elpis/-/elpis-3.0.0.tgz)与独立缓存的 npm pack 下载件、原归档、两份标签构建件逐字节相同。已安装文件逐一对照原归档。官网与主分支说明在发布后更新，压缩包内留有打包时的待发布文字。以后复验该版本请使用原标签和原归档。

## 发布前与发布过程

- 核对远端 main、正式标签、两锁、原 SHA-512、维护者、公开访问、旧 latest 和目标版本未占用。原 npm 会话返回 401，使用单独临时配置进行官方网页登录和发布确认，确认账号为包维护者。发布后已注销本次临时会话。
- 按授权仅向 [npm Bulk Advisory](https://docs.npmjs.com/cli/v10/commands/npm-audit/#bulk-advisory-endpoint) 提交公开第三方生产包的包名和版本。06:40:32 UTC 首次查询，框架 352 条与空应用 335 条生产路径合并为 331 个包名、393 个版本组合。HTTP 200，返回空对象。未上传项目、私有依赖、源码、凭据、开发清单或完整锁。
- 下载 [OSV 公告](https://osv-vulnerabilities.storage.googleapis.com/npm/all.zip) 在本机复核。快照 04:03:56 UTC，234933 条。原两锁生产零匹配。保留[开发工具 18 个公告及原 405 事件](v3-23-final.md)。本次结果仅覆盖受测版本与时间。
- 默认缓存写入受限，换用独立缓存完成 `npm publish --dry-run`。以 `--access public --tag latest --ignore-scripts` 向官方注册表提交指定 tgz。CLI 受理初期 latest 仍为 2.2.0。3.0.0 元数据生效后下载曾返回 404，未重复发布。06:50:50 UTC 记录到匿名直接下载 HTTP 200，随后标准 npm pack 也通过。

## 消费端与严格回归

两份全新临时应用分别使用独立空缓存、无凭据配置与官方源。Node 22 指定 `@fsiaonma/elpis@3.0.0`，Node 24 使用默认 `@fsiaonma/elpis`。均采用 `npm install --save-exact --engine-strict --omit=dev --ignore-scripts --no-audit --no-fund`，核对 `npm ls --omit=dev --all`、入口真实路径、CLI、版本、锁、下载地址、完整性和逐文件内容。随后运行[快速开始](../../../docs/guide/quick-start.md)与[库存示例](../../../examples/stock/README.md)。

两次安装各 313 个包，新锁和生产树分别一致。此前本地消费锁安装 310 个包。新锁中 338 条公开第三方生产路径，含 320 个包名、336 个版本组合。相对首次请求新增 10 个包名涉及的 12 个版本组合，已于 06:52:00 UTC 按原范围补查，仅发差集。HTTP 200，空对象。OSV 本机复核新锁也无匹配。实际应用仍应复核自己的锁文件。

| 检查项，测试组有重叠 | Node 22.22.0 | Node 24.24.0 |
| --- | --- | --- |
| 标签构建、lint、依赖、文档产物、能力快照、严格重扫与压缩包比对 | 通过 | 通过 |
| 标签全量通过 / 失败 / 跳过 | 402 / 0 / 0 | 402 / 0 / 0 |
| 项目查询、定向回归、审计脚本 | 19、126、5 通过 | 19、126、5 通过 |
| npm 安装文件、AI 回归 | 518/518、39/39 | 518/518、39/39 |
| 权限和来源复验、合成反例 | 25 轮、3/3 | 25 轮、3/3 |
| HTTP、SSE 与 Nginx 1.29.0 | 直连、代理各 100 轮 | 直连、代理各 100 轮 |
| 临时 MySQL 9.6.0、内置 Docker Sandbox | 通过、5/5 | 通过、5/5 |
| 2.2.0 原锁回退与新旧备份独立恢复 | 通过 | 通过 |

沿用[初验](v3-23.md#本机复验)及[来源复核](v3-23-final.md)的命令与判据。macOS arm64，npm 10.9.4。先按锁严格离线安装再构建。安装后回归使用 npm 安装的运行时，编译和测试工具由隔离源码副本提供。各独立进程 19 项通过，核对一次收包与完成、同端口、同实例、201、Skill 拒绝和业务零读取。三个异常响应均能阻止通过。未复现原 405。

每版每条路径 600 次成功、203 次预期拒绝、500 次保存及 2 次取消。数据库提交回滚、拒绝 DDL、零会话和 Sandbox 权限、成功、失败、超限、超时及清理通过。使用 npm 下载件执行 `node sdd/part5-ai-engineering/release/v3-23/verify.cjs <下载件路径>`，核对入口、旧锁恢复、同线程续写、历史 Trace 保留和数据隔离。未使用真实生产数据、付费模型或外部业务仓库。

## 官网与交接

[官网](https://fsiaonma.github.io/elpis/)按 npm 发布时间更新。双语 README、升级指南和快速开始改为从 npm 固定安装。保留离线校验和回退说明。旧站点在正式状态断言上按预期失败。更新后 `npm run docs:build` 生成 41 页，`ELPIS_PREVIEW` 为 false。隔离副本重跑 Node 24 发布用例 45 项及全量 402 项。Chrome 在 1440、390 和 320 宽度核对首页、快速开始、升级、工程基准、更新日志共 15 组，检查通过。

发布后的 main 仅推进文档、站点与 SDD，包含上一轮远端验收记录。[部署工作流](https://github.com/fsiaonma/elpis/actions/workflows/pages.yml)按此次推送的提交核对，线上首页及两个脚本比对[登记的站点摘要](v3-23-npm-results.json)。工作流回执与线上取证留在本机忽略目录 `outputs/verification/v3-23/npm/`。后续不自动改包、打标签或推进其他项目。
