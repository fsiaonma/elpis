# OP-02 官网交付 · 第四批镜像

沿用 [Part 7 AC-02](../spec.md)。本专项交付 fsiaonma/elpis 的 docs 静态站，目标为既有单节点 K3s 的内网服务。框架、npm 包、Pages、原有 CI 和 docs 工作区内容保持不变。范围仅含本地开发、测试、交接。远端执行、访问与费用确认由主协调窗口负责。

1. 锁定 main 完整提交，在隔离目录重建静态站，交付独立 linux/amd64 scratch 镜像。容器非 root、无写入需求。HTTP 8080 的 GET /ready 返回 ok，/version 返回 40 位小写提交，/ 与站内资源可用。挂载 /tls/tls.crt 和 /tls/tls.key 时同时提供 HTTPS 8443。缺少一半或证书损坏需停止。
2. 仅原仓维护者从 main 手动或通过官网源码推送触发。禁止从 PR、叉仓、非指定账户、旧提交或错误分支取得发布路径。先验证文档、服务器和实际镜像，后向 ghcr.io/fsiaonma/elpis-site 推送。只使用短期 GITHUB_TOKEN。不放宽包可见性，不开放入口，不授予集群权限。
3. 保留 sha-完整提交 标签和 OCI 来源，候选标记 candidate 只能指向按摘要拉回、镜像 ID 与健康均通过的版本。版本摘要变化、主分支前进、权限不足及错误响应均须阻断。测试用合成传输和本机容器，真实 GHCR、Actions、ECS 和回退另验。
