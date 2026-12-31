# Part 5 · WEB · Elpis 官网

[Part 5 总览](../README.md) · [需求](spec.md) · [实施](plan.md) · [任务与验证结果](tasks.md) · [产品依据](../dx/dx-01.md)

2026-12-29，11/11 项验收完成。[线上验收与复跑方法](web-11.md) · [官网](https://fsiaonma.github.io/elpis/) · [应用](https://fsiaonma.github.io/elpis/applications/) · [文档](https://fsiaonma.github.io/elpis/#index.md)

## 页面分工

| 入口（相对官网） | 读者与操作 |
| --- | --- |
| `./`、`index.html` | 新访客了解框架、安装、进入应用或文档。星空仅作背景，可切换和暂停。 |
| `#index.md` | 中文文档概览、图解和历史入口。保留旧短锚、双井号及直接打开文件。 |
| `#guide/quick-start.md` | 空应用安装教程，继续沿用既有版本和代码。 |
| `applications/` | 查看十二个公开应用及对应网站。应用独立运行，展示不代表后端验收。 |
| `en/home/`、`en/applications/` | 英文品牌页和应用页。`en/` 留给英文指南，章节与中文互链。 |
| `read/`、`harness/` | 无脚本阅读和历史对比，保留原路径。 |

## 复验依据

基准提交 c9465c3。保留 DX-05 的 50 页历史 ID 样本 [anchors.json](anchors.json)，另查 DX-02 已迁移的章节、现有 56 页、英文 14 章和静态中文 17 篇。旧画布和 SVG 渐变色 ID 属于内部绘图标识。产品导航与文档目录各自维护，保留文档的发布检查、测试和单项目交付约束。

## 本地复验

从锁文件安装依赖，准备 Chrome 和 Node.js 22.12+。在仓库根目录执行以下命令。构建只使用本仓库内容，Chrome 通过请求拦截读取本地 docs/ 文件，模拟 GitHub Pages 的子目录。

```sh
npm run build
npm run docs:build
npm run verify:content
npm test
npm run lint
node scripts/website/home.cjs
node scripts/website/gallery.cjs
node scripts/website/mobile.cjs
node scripts/website/routes.cjs
git diff --exit-code -- docs
```

- `home.cjs` 检查首次访问、绘制像素、真实导航、十二个公开地址、图片解码、双语切换、搜索和历史记录。仅记录单次浏览器加载时间。
- `mobile.cjs` 查无脚本正文、四页各十种宽度、键盘、暂停、离屏停绘和 GPU 降级。`routes.cjs` 复核中文文档与历史入口。给脚本加 `--live` 可在部署后对 package.json 的官网地址执行同一套验收。
- 首页与应用页由 [render.mjs](../../../docs/site/render.mjs) 生成。修改展示资料先查 [apps.mjs](../../../docs/site/apps.mjs)。英文指南和无脚本阅读有各自的生成器。中文主入口保留文档壳和构建标记，标记之间的产物由构建更新。
- GitHub Actions 在 PR 内运行三项浏览器验收，Pages 由 main 的既有工作流部署。发布后应匹配部署 SHA 并核实线上关键资源与目标 docs/ 的字节内容。
