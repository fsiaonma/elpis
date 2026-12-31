# 官网交付检查表

[规格](spec.md) · [方案](plan.md)。基线 main 4b3ac1d89854484e0fa8adf926b1eb67a669d6c2，初始工作区干净。

- [x] 先补站点服务、镜像和发布策略的失败测试。
- [x] 暂存官网，验证首页、资源、版本、TLS 和请求限制，运行本机 amd64 镜像。
- [x] 复用现有 Action 固定提交，加入手动及 main 官网源码触发，先测后推。合成负例核对来源、可见性、版本、异常与候选阻断。
- [x] 框架回归、npm 归档与变更范围复核，单列本机证据和远程待验项。

## 本地结果

- 首轮 4 项 Node 用例和 Go 服务测试因缺少入口失败。后续增加 GitHub 元数据与 Docker 命令替身。现在 `node --test scripts/elpis-site/delivery.test.cjs` 5/5。验证非原仓、非维护者、错误分支、旧提交、错误摘要、公开包、错版与健康失败不能推进候选。测试使用合成令牌。工作流 YAML 与权限、Bash 语法已本地核对。
- 在根目录执行 `bash scripts/elpis-site/build.sh "$(git rev-parse HEAD)" "$PWD/outputs/elpis-site/新目录"`。脚本只从提交快照重建 docs，运行 Go 测试后交叉编译。Node 22.22.0、Go 1.27.1。两次独立构建的 amd64 ELF 逐字节相同。核对 135 个公开文件与仓库内容一致。构建脚本来自本次工作区。
- 本机旧构建器把零文件基础层标成了 arm64，改为 Buildx 后用 `bash scripts/elpis-site/image.sh 构建目录 完整提交` 验证实际 linux/amd64 容器。只读根，UID/GID 65532，禁网。再以临时合成证书挂载 TLS，容器内回环探测 HTTP 8080 与 HTTPS 8443 各 7 个路径均为 200，版本为精确 40 字节，拒绝错误主机名。测试容器、标签和临时证书已清理。
- 独立副本执行 `npm run build` 和 `npm test`。首次沙箱禁止监听，随后仓内临时应用沿父目录解析到另一份框架。改用独立于 npm 项目的测试目录后 **636/636 通过**。未改变既有测试。两组 `npm pack --offline --ignore-scripts --dry-run --json` 的 581 个文件与 integrity 相同。docs、已有 Pages/CI、package.json 与锁文件无改动。
- 此处仅完成镜像和工作流的本机验收。尚未确认托管 Runner、私有 GHCR 的授权和费用、真实包可见性、K3s 内网发布及恢复。须由主协调窗口独立核验。未使用现场密钥、外部入口或真实 CI，未提交、推送或发布 npm。

- [ ] 修复首次托管运行的可观测性，回归镜像清单复核和只读回执，复验真实 Actions。

- [ ] 只复用与原仓关联的现有公开官网包，测试拒绝未创建包、私有包和未关联包。
