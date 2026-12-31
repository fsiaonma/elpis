# WEB-11 · 官网线上验收

[规格](spec.md) · [方案](plan.md) · [任务板](tasks.md) · [首页](https://fsiaonma.github.io/elpis/)

2026-12-29，落地范围为 Elpis 主仓库的官网。保留框架 3.0.0 的包与标签。未发布 npm、未接入同级项目，未推进 DX-26 或 DX-27。

## 发布链路

- [PR #4](https://github.com/fsiaonma/elpis/pull/4) 基于 c9465c3，保留 WEB-01 至 WEB-10 的独立提交。公开 [Verify Elpis](https://github.com/fsiaonma/elpis/actions/runs/52537055782) 对 5ba39f2 的两项工作均通过，包含已发布包的 Chrome 快速开始、缺页反例、构建、测试、lint、文档生成、三项官网浏览器检查与归档比对。
- 以 merge 方式合入 main，提交 [f170acf](https://github.com/fsiaonma/elpis/commit/f170acf25a77f7d9ad2d3e03d62eb05b1282b449)。[Deploy docs](https://github.com/fsiaonma/elpis/actions/runs/52537608886) 由该提交自动触发并成功。合并前后的 docs/ 一致。
- 在部署前使用同一份本地新版作对照。比对脚本初次调用遗漏 curl 可执行文件参数，修正后旧站只有 8/29 相同，新目录返回 404。部署后不加缓存绕过参数，匿名复查得到 29/29 相同，覆盖双语首页、应用页、旧指南、站点地图、脚本、样式、八张截图和星空静图。

## 实际浏览器

Chrome 159.0.8154.113 访问正式地址。桌面和手机宽度均核验八张图解码、应用详情定位、语言切换、快速开始、搜索、前进与后退。直接加载 [历史架构图](https://fsiaonma.github.io/elpis/#index.md#fig-architecture) 落入可视区。

| 宽度 | 中文文档 | 站内链接 | 旧锚点检查 | 首次内容绘制 | 画布像素 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1440 | 56 | 771 | 401 | 1500 ms | 1,127,520 |
| 390 | 56 | 771 | 401 | 1372 ms | 138,450 |

四个新页面各查十种宽度，均未横向溢出。无脚本中文 17 篇、英文 14 章可读，70 个历史视图切换通过。缺失 WebGL、着色器编译失败和减少动态效果均显示静态星空，键盘切换、暂停、离屏停绘通过。绘制数据仅为单次网络观测，手机使用 Chrome 视口模拟。未验证外部应用的业务功能、其他浏览器或实体手机帧率。

## 复验与回退

依照[本地准备步骤](README.md#本地复验)构建目标版本。使用与线上 docs/ 相同的检出，在根目录运行，首条命令需要 curl。部署变更后比对历史版本预期会失败。

```sh
node sdd/part5-ai-engineering/website/verify-live.cjs
node scripts/website/home.cjs --live
node scripts/website/mobile.cjs --live
node scripts/website/routes.cjs --live
```

Pages 沿用此前的 Actions 版本，GitHub 提示部分动作面向已弃用的 Node.js 20，本次由 Node.js 24 执行成功。保留为部署工作流维护项。如需回退，先在独立分支核实后续改动，再通过回退 PR 恢复合并提交第一父版本的站点及匹配的验证逻辑，跟踪 Pages 并对回退目标重新比对。
