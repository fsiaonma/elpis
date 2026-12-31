# Part 5 · WEB · 官网任务板

[Part 5 总览](../README.md) · [规格](spec.md) · [方案](plan.md) · [入口和验收](README.md)

完成 11/11。按编号顺序逐项验收并提交。每项结果见下方记录。

| 编号 | 交付 | 通过条件 | 状态 |
| --- | --- | --- | --- |
| WEB-01 | 产品定位与页面架构 | 冻结 URL 分工与历史样本 | 通过 |
| WEB-02 | 提取 GENESIS 星空并控制开销 | 双场景可渲染、可暂停，体积有上限 | 通过 |
| WEB-03 | 独立中文首页与导航 | 首页、文档、前进后退和安装入口可操作 | 通过 |
| WEB-04 | 恢复八个 Applications 入口 | 八个唯一公开地址与文档隔离 | 通过 |
| WEB-05 | 应用真实截图与介绍 | 预览有来源且逐张可读 | 通过 |
| WEB-06 | 独立 Applications 展示页 | 直达应用、返回与窄屏可用 | 通过 |
| WEB-07 | AI 协作和框架能力 | 规则、调用、复验均有真实指南入口 | 通过 |
| WEB-08 | 中英文品牌首页 | 双向语言切换，原英文教程可读 | 通过 |
| WEB-09 | 移动端、低性能与无脚本兼容 | 键盘、降级、离屏与小屏实测 | 通过 |
| WEB-10 | 旧链接、SEO 和浏览器性能验收 | 生成幂等，兼容矩阵和体积通过 | 通过 |
| WEB-11 | 公开 CI、部署和线上实测 | 真实 PR、Pages 和线上复核通过 | 通过 |

## 验收记录


### WEB-01 · 产品定位与页面架构

确定根地址、文档和应用的分工。先验证缺失历史清单会失败，再冻结 DX-05 的样本。`npm run build`、基线 `npm test` 450 项通过。`node_modules/.bin/mocha test/release/website.test.js test/release/docs.test.js` 34 项通过，后文的“文档回归”均指该命令。此项不变更站点，浏览器矩阵见 WEB-10。

### WEB-02 · 提取 GENESIS 星空并控制开销

先确认缺少渲染器时回归失败。从用户提供的 GENESIS-Dive.html 保留种子粒子、旋臂、星云和光晕，移除其他场景。上限为桌面 96,000 星 / 162 万像素、窄屏 26,000 星 / 38 万像素，慢帧降采样。`node --check docs/site/sky.js`、文档回归 35 项、Chrome 双场景切换、暂停和减少动态效果通过。由同一画布导出静态 WebP（208 KiB）。未测各机型 GPU 帧率。

### WEB-02 补充 · 希望之星

- [x] 接入双语首页，验证镜头、交互、静态降级、资源预算和导航。

- 旧版在新镜头和封面两项检查失败。更新后，星环、黑洞和返航共用一条时间线。暂停时切段直接定位，文档页、后台和离屏停止绘制。WebGL 上下文恢复不会刷新页面。脚本单项上限从 24,000 字节调整到 32 KiB，含两张备用图的全部首屏资源共 328,083 字节，低于 500 KiB。
- 独立工作树的 .git 为文件，ghooks 安装失败。在独立依赖目录按锁文件执行 npm ci 后构建通过。npm test 通过 468 项，npm run lint、npm run verify:content、npm run docs:build、git diff --check 和官网专项 12 项通过。
- Chrome 本地执行 scripts/website 下 mobile、home、gallery、harness、routes 五组检查。复核 92 组布局、暂停切段、静图、WebGL 丢失与恢复。同步架构文档后重测首页和 56 页路由。未测实体手机和其他浏览器。线上以该 PR 对应的 Pages 部署和匿名访问结果为准。

### WEB-03 · 独立中文首页与导航

先确认独立入口缺失。增加静态首页、版本、安装命令和导航，按需挂载文档依赖，文档品牌标志可回首页。`npm run docs:build`、`npm run verify:content` 与文档回归 36 项通过。Chrome 在 1440 和 390 宽度检查首屏，桌面实测 file://、无 CDN、快速开始、返回、前进和概览。应用入口与无脚本操作在后续项补齐。

### WEB-04 · 恢复八个 Applications 入口

缺少应用时首项 demo 断言失败。复用 3055d19 的标识和公开地址，Playlab 按当前站名改为“万物互联实验室”。构建、内容检查、文档回归 37 项通过。Chrome 匿名打开八站均为 HTTP 200，逐一检查标题、用途。1440 / 390 首页应用跳转和八张卡片可见。未访问私有数据或验证外部业务。

### WEB-05 · 应用真实截图与介绍

先复现卡片缺图与用途。2026-12-29 从 apps.mjs 各公开地址匿名访问，Chrome 1280×800 采集，Resume Studio 和 AI Radar 使用首屏，其余使用页面内产品示例。逐张目检，经 `cwebp -resize 800 500 -q 88` 转码。Chrome 8/8 解码通过，最大 82 KiB。构建、内容检查及文档回归 38 项通过。预览为采集时的静态示例，外站后续更新不会自动改图。

### WEB-06 · 独立 Applications 展示页

先确认独立页面缺失。新增静态 applications/，共用应用清单和站点导航，每项提供可分享的 #elpis-… 以及独立预览。构建、内容检查与文档回归 39 项通过。Chrome 1440、390、320 实测从首页进入，锚点刷新定位、原图 800 像素、返回和宽度均通过。只链接公开站点。

### WEB-07 · AI 协作和框架能力

先检出首页缺少 stock.read。用合成库存说明授权、执行与回答分别复核，提供业务、运行时和维护入口。从仓库根直接运行示例误读主项目声明，报 CAPABILITY_NOT_FOUND。改在临时副本 stock/ 下执行 `node check.js && node agent.js`，通过并得到 answer-mismatch → passed (fixed)。构建、内容检查与文档回归 40 项通过，Chrome 点通 12 个章节入口。未调用付费模型。

### WEB-08 · 中英文品牌首页

初验缺少英文品牌页。增加 en/home/、en/applications/，共享数据与版式。保留 en/ 的教程搜索与章节，调整静态阅读回链。构建、内容检查与文档回归 41 项通过。Chrome 1440、390、320 实测双语首页、应用页往返和英文快速开始回中文同章。外站截图保留原语言。

### WEB-09 · 移动端、低性能与无脚本兼容

先复现禁用 JS 后快速开始停在空哈希页面。中文入口默认直达静态阅读或原文，增强后恢复文档路由。`node scripts/website/mobile.cjs` 在本机 Chrome 通过 40 组宽度、键盘、17+14 篇无脚本正文、无 WebGL、编译失败、切换、暂停、离屏及窄屏绘制上限。动态切换减少运动后曾在媒体事件前断言，改为等待控件隐藏后通过。构建、内容检查、文档回归 42 项通过。使用浏览器模拟，未测真机。

### WEB-10 · 旧链接、SEO 和浏览器性能验收

先复现规范地址缺失，再生成四页语言映射与六项站点地图。把 [三项 Chrome 检查](README.md#本地复验) 加入 PR 工作流。桌面和移动各 56 页、771 条站内链接、401 次旧锚点及 70 个历史视图通过，含禁止本地存储。双语、搜索、前进后退和首页延迟加载通过。核心静态文件 264,796 字节，首屏未请求文档包。首次内容绘制本机单次 88 / 48 ms，不代表线上。`npm run build`、`npm test` 460 项、lint、内容比对、重复 docs:build 与差异检查通过。本地 npm pack 归档只含原有 5 个 docs 文件，无新增站点资源。公开复验见 WEB-11。

### WEB-11 · 公开 CI、部署和线上实测

[PR #4](https://github.com/fsiaonma/elpis/pull/4) 两项公开 CI 通过，main 合并为 f170acf 且 Pages 部署成功。线上 29/29 文件比对和三项 Chrome 验收全部通过。[部署证据](web-11.md)记录了上线前反例、命令、视口与实测边界、既有 Node.js 20 告警和回退方式。此项仅提交验收工具与记录。

### WEB-09 补充 · 宽屏首页

- [x] 缩小宽屏首页留白，核对导航、主标题和应用区对齐及窄屏兼容。

在 1728 × 962 视口先复现单侧 224 px 留白。调整中英文首页内容容器后，实测为 86.4 px，导航、介绍、应用区及后续区块左侧对齐。独立应用页和 Harness 页的内容宽度不变。Chrome 运行 scripts/website 下 mobile、home、gallery、harness、routes，新增两种桌面宽度的双语回归通过，原 40 组布局、星空切换与降级、历史入口均通过。npm run build、重复 docs:build、verify:content、lint、文档专项 47 项及 npm test 464 项通过。本次仅本地验收，手机为模拟视口。

### WEB-03 与 WEB-08 补充 · 首页标语

- [x] 核对双语首页标语、浏览器标题和「AI 全栈」在不同宽度的高亮与折行。
- [x] 中文首页「AI 全栈」后加一个空格。新增断言先失败，更新模板后官网 12 项测试通过。`npm run build`、`npm run docs:build` 和 `node scripts/website/mobile.cjs` 通过。沙箱禁止本机监听，`npm test` 在本机重跑 474 项通过。

旧标语首先未通过新增的双语静态检查。更新标语及标题，亮蓝色强调「AI 全栈」。Chrome 在 1728 宽度中文单行，320、390 宽度中文分两行，两种语言的高亮均未被拆开。npm run build、lint、重复 docs:build、verify:content、文档专项 48 项、npm test 465 项和 scripts/website 下的 mobile、home、gallery、harness、routes 均通过。手机验证使用模拟视口。

### WEB-04 与 WEB-06 补充 · 全屏示例

- [x] 核对中英文首页和应用页的 8 张卡片、全屏示例、返回及无脚本访问。

旧卡片没有示例地址，Chrome 点击后未出现对话框。改为按需创建全屏 iframe，顶部保留项目官网、新标签页和关闭入口。关闭时移除 iframe 并恢复卡片焦点。禁用脚本时沿用原官网链接。复验发现焦点进入示例后 Esc 无法关闭外层，已补同源键盘处理与内层弹窗优先的回归测试。

- `npm run build`、两次 `npm run docs:build` 产物一致性、`npm run lint`、`npm run verify:content`、文档相关 49 项、`node --test sdd/part5-ai-engineering/apps/*.test.cjs` 6 项及 `npm test` 466 项均通过。
- `node scripts/website/gallery.cjs` 离线验证双语四页共 32 次打开和关闭、地址、尺寸、滚动位置与焦点。home、mobile、harness、routes 四组 Chrome 回归通过。
- Chrome 在本地生成的官网页面按 Pages 同源路径加载 [8 个公开示例](../apps/apps.json)。桌面点击、示例内 Esc 退出及 390 × 844 模拟触屏开关各通过 8/8。部分示例自身的窄屏布局仍拥挤，尤其是 RAG 的侧栏和正文。本次未修改示例仓库，未验收真机和合并后的主站部署。

### WEB-08 与 WEB-09 补充 · 首页排版

- [x] 复现并修复首页按钮、开发工具链接、区块间距和短说明折行，复验双语及文档返回路径。

Chrome 1440 宽度从文档返回首页，旧版回归检出三栏箭头和底部按钮偏上、开发工具链接出现四条额外横线、中文说明末行只剩“库。”。隔离两套页面的工具栏类名，共用按钮对齐规则，收紧区块间距，按卡片宽度调整标题和分句。英文 370 以下原设计隐藏图标，测试仅测量可见图标。

- `npm run build`、重复 `npm run docs:build` 产物比对、`npm run verify:content`、`npm run lint`、文档与应用专项 50 项、`node --test sdd/part5-ai-engineering/apps/*.test.cjs` 6 项通过。首次 `npm test` 的本地监听被沙箱拒绝，放行后 467 项通过。
- `node scripts/website/mobile.cjs` 覆盖双语四页 72 组布局，另验从中文文档返回、宽屏对齐、无脚本和星空降级。home、gallery、harness、routes 均通过。手机使用 Chrome 模拟视口，未测真机。公开检查与部署以合并提交对应的 GitHub Actions 为准。

### WEB-09 与 WEB-10 补充 · 文档及内页排版

- [x] 复查文档、应用页和 Harness 页面，修复窄屏排版并补充浏览器回归。

旧版在 320 px 下有 163 个中文代码块的内容与复制按钮相交，快速开始的上下篇宽度不一，搜索长链接越界，历史演示从第三步起选中项不可见。中英文代码和操作区分开滚动，收紧窄屏列表缩进，表格保留列宽并局部滚动。统一翻页宽度，修正搜索面板、静态指南、应用入口和实践折叠区，定位英文目录与历史步骤的当前项。

- `npm run build`、`npm run docs:build` 重复生成、`npm run verify:content`、`npm run lint`、`node --check docs/app.js`、文档与应用专项 50 项、`node --test sdd/part5-ai-engineering/apps/*.test.cjs` 6 项、`npm test` 467 项通过。
- `node scripts/website/routes.cjs` 在 1440、390、320 宽度各复核 56 页、771 个链接和 401 个锚点。另验搜索横竖屏、静态表格、14 个英文章节及 70 个历史视图。gallery、harness、home、mobile 均通过。Chrome 另查 8 种宽度，中文 278 个代码块未检测到遮挡。模拟剪贴板核对中英文复制内容，抽查明暗主题。未测实体手机及其他浏览器，长代码和宽表格仍需在各自区域横向滚动。

### WEB-03 与 WEB-10 补充 · 文档首次显示

- [x] 复现并修复首次打开文档时的无样式闪屏，复验慢加载、失败、路由切换、图解与内页排版。

旧版在 Chrome 延迟样式时触发 `styles.css pending: exposed guide`。直达章节先显示内联加载提示，必要脚本和样式到齐后按当前地址打开文档。外部字体和高亮仍可选，资源失败时保留静态指南。核对三个原冲突文件无未合并项，图解与前次排版提交均已进入基线。

- `npm run build`、`npm run docs:build` 两次生成一致、`npm run lint`、`npm run verify:content`、两份入口脚本的 `node --check` 和 `git diff --check` 通过。文档与应用专项 51 项、`node --test sdd/part5-ai-engineering/apps/*.test.cjs` 6 项、`npm test` 468 项通过。
- `node scripts/website/home.cjs` 复验入口脚本、样式、正文包及渲染脚本延迟，加载中后退、再选章节、深链定位和样式失败。routes、mobile、gallery、harness 通过，含 1440、390、320 宽度各 56 页、759 个链接、401 个锚点、12 张连续图和放大操作。使用 Chrome 模拟视口，未在实体手机上复测。

### WEB-09 补充 · 文档概览图解

- [x] 取消图解二级菜单，按顺序连续展示 12 张图，复核桌面、手机、深链与放大。

原来直达第 8 张时仅该图可见。移除桌面导航、手机下拉框和单图选择逻辑，保留编号、说明、原图比例、懒加载和链接。双语 README 标语与官网统一。

- `node scripts/website/routes.cjs` 在 Chrome 1440 和 390 宽度核对 12 张图的顺序、宽高、放大和退出，各 56 页、759 条站内链接、401 次锚点及 70 个历史视图通过。站内链接减少的 12 条为已移除的二级菜单。
- `npm run build`、两次 `npm run docs:build` 入口比对、`npm run verify:content`、`npm run lint`、`node dist/cli.js capability snapshot --check`、`git diff --check` 和 `npm test` 467 项通过。微调标语下方说明后重新运行 `_ENV=local node_modules/.bin/mocha test/release/{docs,website}.test.js` 46 项通过。README 使用 GitHub 风格本地预览，中文标语在 390 宽度一行，320 宽度自然折行。未做真机和线上部署验收。

### WEB-09 补充 · 首页与应用页

- [x] 统一双语首页和 Applications 宽度，移除 Harness 展示页，验证两种语言的导航、旧书签及响应式布局。

改前 1687 px 宽度下首页单侧留白约 84 px，应用页受 1280 px 上限限制。现在两页共用容器，宽屏单侧留白 6%。旧站点入口转向对应语言的维护指南，历史演示仍可直接访问。

- 改前 README 和导航 3 项检查、宽屏边距检查失败。改后 `npm run build`、两次 `npm run docs:build` 产物比对、`npm run verify:content`、`npm run lint`、`git diff --check`、`node dist/cli.js capability snapshot --check` 均通过。文档、网站、应用专项 51 项、`node --test sdd/part5-ai-engineering/apps/*.test.cjs` 6 项、`npm test` 468 项通过。
- Chrome 运行 `scripts/website/{mobile,harness,home,gallery,routes}.cjs` 和 `sdd/part5-ai-engineering/apps/legacy.cjs` 通过。覆盖 320 至 1920 px 共 92 组布局、无脚本导航和跳转、应用弹层、12 张连续图解和历史链接。未测实体手机和其他浏览器。

### WEB-09 补充 · 面向编程助手的架构总览

- [x] 更新架构总览和两条库存示例路径，核对 3.0 运行边界、历史图解和窄屏阅读。

改前新增回归在第 2 张失败，旧顺序直接进入服务启动。重绘首图，补上编程助手核查改动、服务和 Skill 共用 Core 两图，更新运行时和工具图的接口标注。中文概览共 14 张，保留 12 个原锚点。前三张由 `docs/site/diagrams.mjs` 生成桌面和窄屏 SVG，也可在静态指南阅读。

- `npm run build`、`npm run docs:build`、`npm run verify:content`、`npm run lint`、`node dist/cli.js capability snapshot --check`、`git diff --check` 通过。隔离副本连续构建两次，入口、正文包、静态阅读和 SVG 一致。`npm test` 469 项通过。并行导航改动合入工作区后复跑文档和网站专项 48 项通过。
- `node scripts/website/routes.cjs` 在 Chrome 1440、390、320 px 逐一核对 56 页、761 条链接、405 次锚点，放大切换、静态图解及 70 个历史视图通过。另查明暗主题、文字边界及 1720、390、320 px 的顶部导航遮挡。未测其他浏览器及实体手机。
- [PR #10](https://github.com/fsiaonma/elpis/pull/10) 经两项检查后合入，首次 [Pages 部署](https://github.com/fsiaonma/elpis/actions/runs/52575282184) 成功。线上 8 个 SVG 与提交一致。Chrome 1720、390、320 px 直达、放大和静态阅读通过。连续切换宽度时旧图曾暂时占用原比例。暂停窄屏图响应复现，图高从 191.25 px 跳到 860.25 px。按目标比例预留空间后，两个方向的加载前后高度差均为 0。已将双向延迟加载纳入 `scripts/website/routes.cjs`，本地路由及网站专项通过。
- [PR #13](https://github.com/fsiaonma/elpis/pull/13) 部署后线上双向切换高度差为 0。完整路由检查另检出固定比例的 11 张图在下载前丢失占位高度。将自定义比例限定到提供窄屏资源的图片，其余保留原生宽高比。Chrome 暂停 SVG 响应时，修前 11 张高度为 0，修后 14 张均有占位。三种宽度路由、静态阅读和 48 项文档及网站检查通过。

### WEB-03 补充 · 文档主导航

- [x] 保留官网顶部菜单，核对加载过程、主导航切换、章节定位、目录与搜索。

旧版在延迟加载时触发 `missing site navigation on 文档`。现在只切换首页正文和文档，保留同一主导航。静态指南及英文指南复用导航模板，手机目录与搜索另放在下方。复核首帧时还检出减少动态效果模式下标题短暂变黑，已关闭该模式下的过渡并加回归检查。

- `npm run build`、两次 `npm run docs:build` 产物比对、`npm run lint`、`npm run verify:content`、`git diff --check`、文档与应用专项 52 项、`npm test` 469 项通过。
- Chrome 执行 `scripts/website/{home,mobile,gallery,harness,routes}.cjs` 通过。1440 和 390 px 从首页和应用页进入文档，逐项核对菜单位置、选中态、前进后退与切换语言。另测 8 种视口的定位、92 组响应式布局、三种宽度各 56 页、761 条链接、405 个锚点。保留工作区中的图解更新。未测实体手机和其他浏览器，未推送或部署。

### WEB-03 与 WEB-09 补充 · 文档目录和流程图

- [x] 对齐文档目录、调整选中态与操作反馈，按总览样式统一流程图，复测窄屏及章节引用。

- 旧版在 1622 px 下标识距左侧 97.31 px，目录搜索距左侧 18 px。共用导航宽度后，1622、1440、1024 和 861 px 下搜索框与分组左侧和标识相差不到 1 px。手机目录增加关闭按钮，验证点击与 Escape 收起和焦点返回。
- 沿用前 3 张图解的明暗色板和组件重绘其余 11 张，补齐窄屏版。保留图解锚点、章节入口及图片占位。861–1010 px 的正文用竖版，放大用横版。Chrome 逐张测量 28 个 SVG，未检出文字相互覆盖或超出画布。
- `npm run build`、两次 `npm run docs:build` 产物比对、`npm run lint`、`npm run verify:content`、`git diff --check`、文档与网站专项 53 项、`npm test` 470 项通过。Chrome 执行 `scripts/website/{home,routes,mobile,gallery,harness}.cjs` 通过，覆盖慢加载、切换宽度、键盘、92 组响应式布局和 1440、390、320 px 各 56 页、761 条链接、405 个锚点。未测其他浏览器和实体手机。

### WEB-03 与 WEB-09 补充 · 目录滚动和运行时样稿

- [x] 隐藏目录滚动条并保留滚动操作，提供一张独立运行时样稿供确认。
- 原版悬停时目录的滚动条宽度为 `thin`。限定中英文侧栏隐藏滚动条，保留代码、表格和正文原有滚动行为。Chrome 短视口滚轮可到达目录底部，另测桌面键盘和 390 px 模拟触屏，滚动期间正文位置不变。
- `npm run build`、`npm run docs:build`、`npm run lint`、`npm run verify:content`、`git diff --check`、文档与网站专项 53 项、`npm test` 470 项、`scripts/website/{routes,home,mobile}.cjs` 通过。未测其他浏览器及实体手机。
- 运行时分层样稿按四层拆解，在本地预览第 05 张图的替换效果。等待样式确认，未替换站点图解或部署。

### WEB-02 补充 · 连续星空

- [x] 验证四段航程、左侧星光、双语及移动端回归，保留原有产品定位。

旧模板缺少双星与星系，更新前 WEB-02 失败。更新后四段共享一条 64 秒航线，双语标签及暂停切段保持一致。桌面和窄屏静图取自同一渲染器。脚本 31,796 字节，含两张备用图的首屏资源合计 433,613 字节，未放宽原体积上限。

- 本地 npm run build、npm run docs:build、npm run lint、npm run verify:content、git diff --check、官网专项 12 项与 npm test 469 项通过。
- Chrome 运行 scripts/website 下 mobile、home、gallery、harness、routes 通过。覆盖 92 组布局、56 页路由、四段切换与静态降级。另用 1050 × 695 视口实跑一轮，记录 1,922 帧，人物、引路星和镜头中心均在横向 59% 至 87% 区间。检查上下文恢复及文档往返。未测实体手机和其他浏览器。

### WEB-03 与 WEB-08 · 首页品牌口号

- [x] 确认首页口号、技术定位和双语排版，复查窄屏与文档跳转。

- 新增口号回归在旧模板失败。双语模板更新后，官网 13 项、本地 npm test 470 项、npm run build、npm run docs:build、npm run lint、npm run verify:content 及 git diff --check 通过。
- 合入文档侧栏样式后复跑 scripts/website/home.cjs 和 mobile.cjs。Chrome 在 320 至 1920 px 的 92 组页面布局上验证两行口号、技术定位、应用与指南跳转。未在实体手机验证。未调整星空脚本、README 和文档标题。

### WEB-09 · 全套架构插图

- [x] 生成 14 组等轴测插图，核实内容、移动端、路由和侧栏回归。

- 采用确认的第 05 张分层设计。14 张图分别按层次、汇合、分支、循环、时序和字段映射编排。每张生成横版和窄屏版，保留深浅主题、锚点、放大和原生尺寸占位。保留中英文侧栏滚动修复和最新首页。
- 旧版缺少图号，新增回归失败。首轮浏览器检查发现窄屏总览标题越界 21 px，缩短标题后重测 28 个 SVG，无文字越界或重叠。新增 Chrome 画布边界检查。
- `npm run build`、连续两次 `npm run docs:build` 产物比对、`npm run lint`、`npm run verify:content`、`git diff --check`、文档和网站专项 54 项及 `npm test` 471 项通过。
- Chrome 跑通 `scripts/website/{routes,home,mobile,gallery,harness}.cjs`，覆盖 92 组布局及 3 种宽度各 56 页、761 条链接、405 个锚点。另测 1622、390、320 px 的侧栏滚动、主题和位置保持。未用实体手机或其他浏览器。
- PR #18 首次 CI 在从文档回到首页、再次点击文档时超过普通点击的 9 秒限制。该路径创建新画布，复用原有 WebGL 首次交互等待，保留点击和导航位置断言。修改后本地重跑 home.cjs 通过。

### WEB-02 星光汇聚终章

- [x] 先增加正式版起点、五段切换和预览入口隔离的回归用例，再接入确认过的终章，验证中英文页面、完整回环与静态降级。

- 新增 WEB-02 回归在旧版 64 秒时钟上首先失败。接入 80 秒终章后，npm run build、npm run docs:build、官网 13 项、npm test 471 项、npm run lint、npm run verify:content 和 git diff --check 通过。首页预算内资源共 444572 字节，星空脚本 gzip 后 16936 字节。
- Chrome 执行 scripts/website/ 的 home、mobile、routes、gallery、harness 脚本通过。双语五段标签、首帧为 0、终章粒子、暂停与降级正常。另用临时脚本记录到自然播放从 79.9795 秒回到 0.0128 秒。1440×900 和 390×844 的 WebGL 第 0、80 秒画面逐像素一致。移动端使用模拟视口，实体机性能未测。
- 首次远端检查 52587276428 在中文文档回到首页后的第一次文档点击超出 9 秒。该点击沿用首页 WebGL 首帧等待上限 45 秒，保留可见性、路由和历史记录断言。复跑本地 home.cjs、官网 13 项与 lint 通过。
- 同步主分支 #18 的文档插图和同一处等待修正后，保留主分支 home.cjs。再次生成首页并通过全量构建、471 项测试、lint、内容检查、5 组浏览器检查和首尾逐像素对比。

### WEB-02 四段航程

- [x] 移除旋涡星系镜头与双语切段，验证自动播放和手动切换。

- 新回归首先在旧脚本的旋涡绘制上失败。移除后，npm run build、npm run docs:build、官网 13 项、npm test 471 项、npm run lint、npm run verify:content 和 git diff --check 通过。
- Chrome 的 home.cjs、mobile.cjs 和双语四段切换通过。额外检查第 28 至 36 秒的黑洞至双星过渡与终章，实播从 67.975 秒衔接至 0.008 秒。1440×900 和 390×844 的第 68 秒与首帧逐像素一致。手机使用模拟视口，未测实体机。

### WEB-02 宽屏两侧留白

- [x] 增加桌面两侧留白，复核导航、正文、星空控件及移动端。

- 新增边距回归在旧版 1440 px 视口测得 96 px，未达到预期。调整后 1440、1720、1920 px 的单侧留白分别为 120、162、192 px。1720 px 下原为 103 px。390 px 下仍约 21 px。临时截图脚本首次误用正文选择器等待文档总览，改用总览标题后复核通过。
- npm run build、npm run docs:build、npm run lint、npm run verify:content、git diff --check、文档及官网专项 54 项、npm test 471 项均通过。Chrome 运行 scripts/website 下 mobile、home、routes、gallery、harness 通过，覆盖 104 组布局和 56 个文档页。手机使用模拟视口，未测实体机和其他浏览器。
- PR #21 同步主分支 #20，保留四段航程与两侧留白，解决三份网站开发记录的追加冲突。重新构建并验证文档产物、54 项专项测试、Chrome 的 mobile.cjs 和 home.cjs，通过 104 组布局和四段动画切换检查。

### WEB-02 黑洞与时空隧道

- [x] 验证双语五段播放、预览控制隔离和移除旋涡星系，检查自动与手动播放、回环及静态降级。

- 官网 WEB-02 回归先在原 68 秒脚本上失败。接入后 npm run build、npm run docs:build、官网 13 项、npm test 471 项、npm run lint、npm run verify:content 和 git diff --check 通过。脚本 gzip 后 19185 字节，预算内首页资源 450335 字节。
- Chrome 执行 home.cjs、mobile.cjs 及双语切段验证通过，覆盖 104 组布局、暂停、五段定位和降级。临时脚本记录从第 0 秒起播，76.9795 秒后进入下一轮的 0.0128 秒。1440×900 与 390×844 的首尾逐像素一致。检查了俯冲、时空隧道与双星画面，未测实体手机。

### WEB-03 与 WEB-08 · 调整首页副标题层级

- [x] 中英文首页将框架定位放在 Elpis 下方，白色加粗并以蓝色突出 AI 全栈。星际口号下移为两行灰蓝色描述。窄屏中文按语义换行，沿用原文、动画和交互。
- 新顺序断言在旧页面失败。修改模板和样式后，npm run build、npm run docs:build、npm run lint、npm run verify:content、git diff --check、58 项专项和 npm test 480 项均通过。
- Chrome 运行 scripts/website 下的 mobile.cjs、home.cjs、prompt.cjs，通过 104 组布局及动效、跳转和复制检查。检查了 1440、390 和 320 像素的本地预览。未部署官网。

### WEB-02 与 WEB-05 · 首页构图与应用截图

- [x] 桌面场景横向基准从 79.3% 移至 75%，同步导出静态首帧。窄屏仍为 64.3%。新增 Chrome 检查在原版 1440 px 视口测到 79.31%，调整后通过。
- 简历分析、AI 智探和 Elpis Lens 使用用户提供的能力画像、模型排行和体验过程截图。其余五张取自各公开展示页 screenshots 目录的 apartment.jpg、plan.jpg、sandbox.jpg、tides.jpg 和 chat.png。八张正面预览统一为 800 × 500 WebP，最大 135116 字节。
- npm run build、npm run docs:build、npm run lint、npm run verify:content、git diff --check 及官网与文档专项 50 项通过。首次 npm test 受沙箱回环端口限制，38 项失败。允许本地监听后复跑 490 项全部通过。
- Chrome 运行 scripts/website 下 home.cjs、gallery.cjs 和 mobile.cjs 通过，覆盖 104 组布局和 32 次全屏打开。另核对五段场景位置、桌面动静画面与双语首页及应用页的截图解码。未测实体手机，未部署官网。

### WEB-03 与 WEB-08 · 精简首页首屏

- [x] 移除中英文首屏的 Codex 提示与验收说明，将员工管理示例并入下方四项开发任务。中文口号在桌面单行显示，窄屏空间不足时按逗号换行。
- 新增检查先复现首屏含任务和中文强制换行。npm run build、npm run docs:build、npm run lint、npm run verify:content、git diff --check、官网与文档及 Coding Agent 专项 59 项、npm test 490 项通过。
- Chrome 运行 scripts/website 下 home.cjs、mobile.cjs、prompt.cjs 通过。复核 1024 px 静态画面时发现行尾贴近星球亮边，调整横屏背景位置后复跑 59 项专项和 104 组布局通过。手机使用模拟视口，未部署官网。

### WEB-02、03、05、08 · 官网发布复核

两轮改动一起通过 [Deploy docs](https://github.com/fsiaonma/elpis/actions/workflows/pages.yml) 发布。以合并提交对应的运行结果为准。用 `node sdd/part5-ai-engineering/website/verify-live.cjs` 比对线上资源，再检查双语首屏、桌面标语、窄屏布局与八张正面预览。
- [PR #23](https://github.com/fsiaonma/elpis/pull/23) 首轮远端 Chrome 在 360 px 下可以单行显示中文，原断言固定要求两行。改为按两个分句的实测总宽度与容器宽度判断，保留桌面单行、英文两行和无溢出检查。

### WEB-05 · 应用卡片简介

- [x] 精简八条双语简介并检查首页和应用页各断点，随 CA-19 交付。
- 首轮 Chrome 在 320 px 复现八条中文简介换行。第一次缩短后仍有一条在 1191 px 四列布局换行，再次精简后通过。保留字号、预览和链接，无裁切或省略号。
- 运行 `node scripts/website/gallery.cjs` 核对中英文首页与应用页各 11 种视口宽度，352 次单行检查和 32 次演示打开通过。`node scripts/website/mobile.cjs` 的 104 组布局通过，使用模拟视口。构建、文档生成、lint、归档内容校验、差异检查、官网专项 13 项、应用专项 6 项与 `npm test` 493 项通过。

### WEB-04 与 WEB-06 补充 · 四个新应用

- [x] 接入呈光 AI、小芽、预演和心屿，核对双语入口、静态链接、预览图与全屏示例。

新应用排在前四位，保留原八项和对应锚点。四张官网截图以 800 × 500 WebP 保存。按四个仓库本地的 `origin/main` 核对能力声明、源码和中英文 README 章节。呈光使用公开仓库名 `elpis-chenguang`。

- 更新断言后先复现 7 项失败。基于 main 单独构建，运行 `npm run build`、`npm run docs:build`、`npm run verify:content`、`git diff --check` 通过。Mocha 的 website、part8、docs 专项 54 项和 `node --test sdd/part8-apps/*.test.cjs` 6 项通过。
- 开发时用 Chrome 核对 104 组布局、48 次模拟演示交互、无脚本访问和首页导航。另从本地双语应用页打开四个真实 Pages 演示，确认首屏控件可见。预演通过 EN 按钮切换语言，其余三项支持英文直达。仅使用模拟手机视口，未验证业务后端。

### WEB-05 与 WEB-06 · 首页六列和应用页三列

- [x] 十二个项目统一官网首页预览，分别调整品牌首页和独立应用页的布局，验证中英文页面。

保留四张新项目官网首页截图，重新采集原八站根路径的首屏，统一为 800 × 500 WebP。1200 px 起首页六列，独立应用页三列。首页窗口用 CSS 透视，手机单列时文字与图片左右并排。独立页沿用平面卡片和查看大图入口。

- 先在 1200 px 复现原版首页四列，手机复查发现网格拉伸标题，调整后通过。Chrome 运行 `scripts/website/{gallery,mobile,home}.cjs`，104 组布局、48 次演示交互、图片解码、导航与键盘检查通过。手机为模拟视口。
- `npm run build`、重复 `npm run docs:build` 的四页比对、`npm run verify:content`、`npm run lint`、`git diff --check`、官网和文档专项 54 项及 `npm test` 553 项通过。部署结果由 main 分支的 Pages 工作流记录。

### WEB-04 与 WEB-06 · 雷达与预演换位

- [x] 中英文首页及应用页将 AI 资讯雷达移至第 3 位，预演移至第 11 位。交换共享清单中的两项，保留各自链接及其余十项顺序。

按上一版 1d95813 的四个页面交换整张卡片生成预期内容，改前顺序检查失败，改后逐字节一致。`npm run build`、`npm run docs:build`、官网和文档专项 54 项、`git diff --check` 通过。全量测试与浏览器回归由 PR 工作流执行。

### WEB-03 与 WEB-08 · 首页标题显示版本

- [x] 将中英文首页大标题改为 Elpis 3.0，复核手机和桌面布局。

共用模板从包版本生成主、次版本号。改前 WEB-03 两项标题断言失败。加上版本号后在 320 px 复现换行，手机字号增加视口宽度上限。Chrome 运行 `node scripts/website/mobile.cjs` 和 `node scripts/website/home.cjs`，104 组布局与首页交互通过。手机使用模拟视口，未测真机。

独立工作树的 .git 是文件，ghooks 安装失败后用 `npm ci --offline --ignore-scripts` 安装依赖。`npm run build`、`npm run docs:build` 重复构建比对、官网与文档专项 50 项、`npm run lint`、`npm run verify:content` 和 `git diff --check` 通过。`npm test` 日志记录 493 项通过，无失败。

### 3.1.0 · 模板与交付验证（2026-12-31）

- [x] 双语 README 补上模板命令与只读交接。

  官网应用调整已合入，保留原工作区。新增断言先在 npm 模板命令缺失处失败。`npm ci --offline --ignore-scripts`、`npm run build` 后运行 `node_modules/.bin/mocha test/release/{coding-agent,docs}.test.js`，47 项通过。比对已发布归档的登记摘要后在临时目录生成两个项目，运行 `npm test`，只读计划返回 `acceptance: not-run`。离线安装 Web 开发工具首次缺 minimatch，补取官方依赖后通过。

  补验本地 npm 归档时，校验程序把两个页内锚点当作归档文件（633 项通过，1 项失败）。改为直达对应语言的模板指南，移除重复入口。保留校验规则，用 `test/release/package.test.js` 中的双语链接用例复跑通过。

- [x] 双语 3.1.0 指南从 npm 安装走到交付检查，明确未验范围。

  首轮两项断言分别缺少 npm 路径和完整交付步骤。改用同一组示例命令生成中英文与无脚本指南，修正英文预览措辞及中文总览的旧版标签页标题，保留旧锚点。已核对正式包生成项目的规则和调用方，审核首次快照后运行 `capability snapshot --check` 和 `npm run delivery`，两者分别返回 matched 和 passed，限合成服务端检查。`npm run docs:build`、coding-agent、docs、website 共 61 项通过。`node scripts/website/prompt.cjs` 初次在换章时读取旧菜单，改为等上一份菜单退出后测位置，保留布局断言。复跑双语 1440、390、320 像素与无脚本路径通过。

- [x] 官网沿用 Skill 区和库存案例展示模板选择与回归过程，核对窄屏、无脚本与文档跳转。

  旧首页缺少可选模板和交付命令，新增断言先失败。现在可键盘选择模板，复制只读预览命令。实测 npm 正式包预览 Web 22 个文件、Agent 14 个文件，均未写入项目。库存示例保留拒绝、错误回答和修复三个结果。两种语言的应用页只更新共享样式摘要。

  `npm run build`、`npm run lint`、`npm run verify:content`、`npm test` 634/634 通过。重跑 `npm run docs:build` 后 146 个跟踪文件逐字节一致。Chrome 运行 `scripts/website/` 下的 `prompt.cjs`、`mobile.cjs`、`home.cjs`、`routes.cjs` 均通过，覆盖 320、390 和 1440 像素、静态指南、键盘与复制、57 页、790 个链接、405 个锚点、16 个英文章节和 70 个历史入口。只更新主仓文档与展示，已发 npm 包内的 README 保持原样，OP-08～10 待验。

### WEB-03 / WEB-08 · 产品入口

- [x] 共享导航与 GitHub 外链在新标签页打开，验证原页保留。

  新用例先复现导航缺少 `target="_blank"`。`npm run build`、`npm run docs:build`、`mocha test/release/website.test.js`（15 项）、`node scripts/website/home.cjs` 通过。六个静态入口检查外链属性，Chrome 在中英文首页点击按钮，模拟 GitHub 响应并确认原址和新窗口隔离。

- [x] 双语 README 从应用价值引导到可执行的第一步，发布材料单独校验。

  先复现三处问题（场景链接过晚、安装命令和模板顺序）。把管理后台、助手复用授权、已有项目回归放在安装之前，安装只指定官方包名并用 `--save-exact` 锁定实际解析结果。`npm run verify:content` 和 coding-agent、project-skills、docs、standalone、website 共 75 项通过。从空目录执行 `npm init -y` 和 `npm install --save-exact @fsiaonma/elpis --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org` 得到 3.1.0。两条预览命令分别列出 22 和 14 个文件，均为 `write: false`，未生成应用。

- [x] 双语官网按用途介绍能力，保留更新记录入口并复验历史链接和交互。

  保留官网终端的 SDD 说明、星空和品牌标语。首页从 Elpis、试用模板和应用案例进入，以 Web、离线 Agent 和可选开发 Skill 展示用途。将归档与回退说明集中到升级指南，保留更新日志、原文档地址和旧标题跳转。快速开始的固定安装命令用于复现示例，继续与 `starter/guide.cjs` 及归档核验一致。产品介绍不绑定发布版本。

  官网与交付用例先复现版本标题、归档提示和导航问题。修正旧锚点映射后，首轮全量仍有 1 项要求 README 展示归档名。改为检查两种语言都指向升级指南且只有该指南列出当前归档。重跑 `npm run build`、`npm run lint`、`npm run verify:content`、`npm test`（636/636）和 `node --test sdd/part5-ai-engineering/apps/*.test.cjs`（6/6）通过。`npm run docs:build` 重跑后 146 个文件逐字节一致，`node --check docs/app.js` 通过。本机 `npm pack` 首次在受限环境退出 255，使用本机缓存重试并运行 `npm run verify:content -- <临时归档>` 通过。

  Chrome 运行 `scripts/website/` 下的 `home.cjs`、`prompt.cjs`、`mobile.cjs`、`gallery.cjs`、`harness.cjs`、`routes.cjs`，覆盖 104 种布局、57 页、792 个链接、406 个锚点、16 个英文章节和 70 个历史视图。`npm run verify:quick-start` 以 npm 正式包跑通空应用开发和生产模式，1366 与 390 像素下均验证签名、拒绝和恢复，已清理。另用正式包跑通库存与推荐示例。未发布 npm，未修改 OP-08～10 待验结论。
