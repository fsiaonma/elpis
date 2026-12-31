# APP-02 · 应用升级规范

1. 在空白检出记录 Node.js、npm、提交和回退版本。Node.js 最低 22.12，核对应用的额外限制。原锁执行 npm ci，再按 [清单](apps.json) 运行已有构建与业务检查，Demo 旧版无 test。不得使用真实用户或付费模型做基线。
2. 用 `npm install --save-exact @fsiaonma/elpis@3.0.0 --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org/` 更新清单和锁。审查来源与依赖变化。重装后从应用根执行 `node scripts/verify-elpis.cjs`。锁值对照[官方 SHA-512](../../../docs/guide/upgrade-3.0.md)，下载内容由 npm ci 校验。禁止本地链接、候选归档或从工作区外解析框架。
3. 检查启动方式、HTTP 授权、SSE 终态、历史 Trace 与会话。内置 AI 使用受信身份与业务策略，签名不能代替授权。未采用内置 HTTP 的应用保留自身路由，缺省拒绝。Web、Job 按原装配验证。记录旧路径是否依赖内部模块及替换依据。
4. 重新执行构建和测试。合成业务证据与线上服务验收分开。部署静态站点不代表后端上线。退回前停写、保全当前数据、锁和密钥版本，在新目录从已核对版本恢复，单独核对迁移后产生的数据、会话和在途副作用。禁止用旧公网入口公开新记录。
5. 每个应用的复验仅依赖本项目和 npm 正式包。回归脚本不得加载其他 Elpis 仓库。测试固定数据需注明来源和用途，保留失败反例及修复依据。
