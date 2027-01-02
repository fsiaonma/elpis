(() => {
  const HOME = 'index.md';
  const legacyGuide = window.ELPIS_VERSION?.startsWith('2.');
  const installCommand = window.ELPIS_PREVIEW && !legacyGuide ? 'npm i @fsiaonma/elpis@2.2.0' : 'npm i @fsiaonma/elpis';
  const REPO = 'https://github.com/fsiaonma/elpis';
  const DOC_SECTIONS = [
    {
      label: '开始使用', open: true,
      items: [
        { path: 'index.md', label: '框架总览' },
        { path: 'guide/collaboration.md', label: '用 Codex 做项目', keywords: '如何与 AI 协作 创建项目 监控 安全 质量 验收' },
        { path: 'guide/assistant.md', label: '四个 Codex Skill', keywords: '接入编程助手 Codex elpis-dev elpis-observe elpis-security elpis-eval AGENTS.md' },
        { path: 'guide/quick-start.md', label: '快速开始', keywords: 'Quick Start 第一个全栈页面' },
        { path: 'guide/codex-3.1.md', label: '项目模板与交接', keywords: '模板 starter elpis delivery 交付验证 --plan AGENTS.md elpis-dev 开发 Skill 交接 SDD 规格驱动开发 需求文档 Spec Kit' },
        { path: 'guide/whats-new.md', label: '开发与维护工具' },
      ],
    },
    {
      label: '业务能力', open: true,
      items: [
        { path: 'guide/capability.md', label: '业务能力 · Capability' },
        { path: 'guide/core.md', label: '执行绑定 · Core' },
      ],
    },
    {
      label: 'AI 开发与维护', open: true, maintenance: true,
      items: [
        { path: 'guide/context.md', label: '业务规则 · Context', detail: '这条规则写在哪里？' },
        { path: 'guide/repomap.md', label: '调用影响 · RepoMap', detail: '哪些调用方可能受影响？' },
        { path: 'ai/sandbox.md', label: '受控执行 · Sandbox', detail: '怎样隔离执行已登记的任务？' },
        { path: 'guide/observe.md', label: '运行核查 · Observe', detail: '这次请求实际执行了什么？' },
        { path: 'guide/eval.md', label: '业务回归 · Eval', detail: '执行结果和回答符合预期吗？' },
      ],
    },
    {
      label: '传统应用开发',
      items: [
        { path: 'guide/structure.md', label: '项目结构与扫描约定' },
        { path: 'guide/dev-deploy.md', label: '开发与部署' },
        { path: 'frontend/entry.md', label: '页面入口与 boot' },
        { path: 'frontend/curl.md', label: '页面请求与 $curl' },
        { path: 'frontend/model.md', label: 'model 与 project' },
        { path: 'frontend/menu.md', label: '菜单与视图' },
        { path: 'frontend/schema-view.md', label: 'Schema 页面', keywords: 'schema-view' },
        { path: 'frontend/components.md', label: '动态组件' },
        { path: 'server/pipeline.md', label: '请求链路与错误码' },
        { path: 'server/controller.md', label: 'Module 与 Controller' },
        { path: 'server/service.md', label: 'Service 与 Provider' },
        { path: 'server/dto.md', label: 'DTO 与参数校验' },
        { path: 'server/auth.md', label: '身份与 Guard' },
        { path: 'server/job.md', label: '一次性任务 Job' },
      ],
    },
    {
      label: 'AI 应用开发',
      items: [
        { path: 'ai/overview.md', label: '应用内 Agent 入门' },
        { path: 'ai/agent.md', label: '定义 Agent' },
        { path: 'ai/skill.md', label: '业务操作 Skill' },
        { path: 'ai/tool.md', label: '工具 Tool' },
        { path: 'ai/mcp.md', label: 'MCP 接入' },
        { path: 'ai/rag.md', label: 'RAG 知识库' },
        { path: 'ai/memory.md', label: '记忆与多轮' },
        { path: 'ai/multi-agent.md', label: '多 Agent 协作' },
        { path: 'ai/guardrail.md', label: '执行约束 Guardrail' },
      ],
    },
    {
      label: '实践教程',
      items: [
        { path: 'guide/crud.md', label: '第一个清单应用' },
        { path: 'guide/first-agent.md', label: '第一个离线 Agent' },
        { path: 'guide/adopt.md', label: '已有项目渐进接入' },
        { path: 'guide/ai-maintenance.md', label: '无密钥库存示例', keywords: 'stock.read' },
        { path: 'guide/examples.md', label: '表格与 Agent 回放' },
      ],
    },
    {
      label: '参考手册',
      items: [
        { path: 'guide/config.md', label: '配置与启动' },
        { path: 'guide/capability-reference.md', label: '声明与核验 · Capability', keywords: 'elpis.capabilities.json verify queryCapability' },
        { path: 'guide/maintenance-reference.md', label: '维护命令与结果速查', keywords: 'Context RepoMap Sandbox Observe Eval' },
        { path: 'frontend/schema-table.md', label: '表格 schema-table' },
        { path: 'frontend/schema-search-bar.md', label: '搜索栏 schema-search-bar' },
        { path: 'frontend/schema-form.md', label: '表单 schema-form' },
        { path: 'frontend/extension.md', label: '前端扩展' },
        { path: 'server/builtin-api.md', label: '内置路由' },
        { path: 'ai/llm.md', label: '模型配置与 LLM 接入' },
        { path: 'ai/api.md', label: 'AI HTTP 与 SSE' },
        { path: 'ai/trace-eval.md', label: 'Trace 与基础断言' },
      ],
    },
    {
      label: '版本与社区',
      items: [
        { path: 'guide/upgrade-3.0.md', label: '升级与回退' },
        { path: 'changelog.md', label: '更新日志' },
        { path: 'guide/benchmark-3.0.md', label: '工程研究', archive: true },
        { path: 'guide/upgrade-2.2.md', label: '早期版本迁移', archive: true },
        { path: 'guide/harness-integration.md', label: '历史联动演示', archive: true },
      ],
    },
  ];
  const MAINTENANCE = DOC_SECTIONS.find(s => s.maintenance).items;
  const FLAT_DOCS = DOC_SECTIONS.flatMap(s => s.items.map(i => ({ ...i, section: s.label })));
  const READING_ORDER = FLAT_DOCS.filter(item => !item.archive);

  // 旧标题按页面隔离，避免同名小节跳到其他页面。
  const ANCHORS = {
    'guide/whats-new.md': {
      'elpis-30-新能力': '开发与维护工具',
      '从-22-到-30': '按问题选择工具',
    },
    'guide/codex-3.1.md': {
      '310--用-codex-创建和接手应用': '用-codex-创建和接手应用',
      '这次新增了什么': '1-安装并预览',
      '1-先预览文件': '1-安装并预览',
      '2-选一个模板创建': '2-可选另建一个空项目',
      'web-问候页面': 'web-开发指引',
      '离线-agent': 'agent-开发指引',
      '3-核对版本并安装': '3-写自己的第一条业务规则',
      '3-核对第一条测试': '3-写自己的第一条业务规则',
      '4-在新会话接手': '5-验证改动并交接',
    },
    'ai/sandbox.md': {
      'sandbox-外部执行接口': '使用外部适配器',
      '兼容-22-的外部适配器': '使用外部适配器',
      '在-skill-中使用': '在-skill-中使用适配器',
      '超时取消和清理': '适配器的超时取消和清理',
    },
    'ai/trace-eval.md': { 'trace每次运行的完整记录': '服务端记录和公开摘要' },
    'guide/harness-integration.md': {
      '五项目联动': '22-历史演示--五项目联动',
      '独立使用': '现在如何验证',
    },
    'guide/upgrade-3.0.md': { '从-220-升级到-300':'从-300-或-220-升级到-311','从-300-或-220-升级到-310':'从-300-或-220-升级到-311' },
    'guide/structure.md': { '30的能力模块': '业务能力模块', '30-的能力模块': '业务能力模块' },
    'ai/overview.md': { '五分钟跑通': '运行前的准备' },
    'frontend/model.md': { 'projectjdjs': 'projectmainjs' },
    'changelog.md': {
      '300--待发布': '300--2026-12-29',
      '300-rc219--待发布': '300--2026-12-29',
      '300-rc218--待发布': '300--2026-12-29',
      '300-rc217--待发布': '300--2026-12-29',
      '300-rc2--待发布': '300--2026-12-29',
      'rc2-试装前': '升级前必须核对',
      '从-220-升级的累计变化': '220--300',
    },
  };
  const HOME_TARGETS = {
    'hero-term-content': 'guide/quick-start.md',
    'harness-integration': 'guide/ai-maintenance.md',
    'stock-question': 'guide/ai-maintenance.md#stock-question',
    'stock-evidence': 'guide/ai-maintenance.md#stock-evidence',
    'schema-demo-body': 'guide/examples.md#schema-demo-body',
    'agent-demo-body': 'guide/examples.md#agent-demo-body',
    'replay-trace': 'guide/examples.md#replay-trace',
  };

  const DIAGRAMS = [
    {
      id: 'architecture', title: '整体架构 · 编程助手与应用内 Agent', doc: 'guide/structure.md',
      desc: '编程助手在开发时查规则、改代码、跑测试。应用内 Agent 在运行时处理用户请求。应用负责定义业务规则、权限和数据范围。',
      src: 'assets/architecture.svg', size: [1320, 963], compact: { src: 'assets/architecture-compact.svg', size: [380, 825] },
    },
    {
      id: 'maintenance', title: '编程助手如何验证一次改动', doc: 'guide/ai-maintenance.md',
      desc: '以库存查询为例，先看 RepoMap 扫描了哪些文件。快照匹配后再引用已覆盖的调用位置，范围外的入口还要单独检查。',
      src: 'assets/maintenance.svg', size: [1320, 1007], compact: { src: 'assets/maintenance-compact.svg', size: [380, 1023] },
    },
    {
      id: 'core', title: '普通服务与 Agent Skill 共用业务规则', doc: 'guide/core.md',
      desc: '应用通过 bindCapability 绑定处理函数。服务和 Skill 调用同一个 invoke，由服务端提供调用者身份，授权通过后才能读取库存。',
      src: 'assets/core.svg', size: [1320, 1238], compact: { src: 'assets/core-compact.svg', size: [380, 1013] },
    },
    { id: 'loop', title: 'Agent 运行循环', src: 'assets/agent-loop.svg', size: [1320, 1067], compact: { src: 'assets/agent-loop-compact.svg', size: [380, 1060] }, doc: 'ai/overview.md', desc: '输入通过 Guardrail 检查后，模型选择动作，运行时执行获准的调用，并把结果交回模型决定下一步。', demo: 'replay-trace' },
    { id: 'runtime', title: 'AI 运行时分层', src: 'assets/ai-runtime.svg', size: [1320, 940], compact: { src: 'assets/ai-runtime-compact.svg', size: [380, 898] }, doc: 'ai/overview.md', desc: '内置运行时默认随 NestJS 启动。应用通过 ai.access 控制 HTTP 调用权限和可见回答，按需接入模型、记忆和检索。' },
    { id: 'tools', title: '工具体系与 MCP', src: 'assets/tool-registry.svg', size: [1320, 1202], compact: { src: 'assets/tool-registry-compact.svg', size: [380, 1311] }, doc: 'ai/tool.md', desc: '注册 Skill、Tool 或 MCP 工具后，还要核对 Agent 的可用动作和调用者权限。' },
    { id: 'rag', title: 'RAG 知识库', src: 'assets/rag-flow.svg', size: [1320, 1184], compact: { src: 'assets/rag-flow-compact.svg', size: [380, 1303] }, doc: 'ai/rag.md', desc: '文档切分、向量化并入库。Agent 通过 retrieve 检索片段，按 docId 引用作答。' },
    { id: 'multi', title: '多 Agent 协作', src: 'assets/multi-agent.svg', size: [1320, 1104], compact: { src: 'assets/multi-agent-compact.svg', size: [380, 932] }, doc: 'ai/multi-agent.md', desc: '父级需获准使用 invoke_agent 并委派目标 Agent。子运行会重新检查动作许可。' },
    { id: 'stream', title: 'SSE 流式时序', src: 'assets/stream-sequence.svg', size: [1320, 1108], compact: { src: 'assets/stream-sequence-compact.svg', size: [380, 987] }, doc: 'ai/api.md', desc: '浏览器接收步骤摘要。会话提交后才发送获准显示的回答和最终步骤。Trace 保存状态需单独核对。' },
    { id: 'boot', title: '启动与构建', src: 'assets/boot-flow.svg', size: [1320, 1029], compact: { src: 'assets/boot-flow-compact.svg', size: [380, 945] }, doc: 'guide/dev-deploy.md', desc: 'serverStart 装配服务，frontendBuild 根据入口生成页面模板。传统应用可设置 aiRuntime: false。' },
    { id: 'pipeline', title: '请求链路', src: 'assets/request-pipeline.svg', size: [1320, 940], compact: { src: 'assets/request-pipeline-compact.svg', size: [380, 919] }, doc: 'server/pipeline.md', desc: '签名校验请求时间。应用还要确认身份，并在读取数据前核对操作和对象权限。' },
    { id: 'schema', title: 'Schema 到页面', src: 'assets/schema-flow.svg', size: [1320, 1010], compact: { src: 'assets/schema-flow-compact.svg', size: [380, 923] }, doc: 'frontend/schema-view.md', desc: '字段配置决定表格、搜索栏和表单中的展示方式。应用负责提供接口和权限检查。', demo: 'schema-demo-body' },
    { id: 'inherit', title: 'model 与 project 继承', src: 'assets/model-inherit.svg', size: [1320, 1232], compact: { src: 'assets/model-inherit-compact.svg', size: [380, 1316] }, doc: 'frontend/model.md', desc: 'model 定义模板，project 按 key 覆盖、新增或保留，一份配置派生出多个项目。' },
    { id: 'render', title: '页面渲染流程', src: 'assets/page-render.svg', size: [1320, 994], compact: { src: 'assets/page-render-compact.svg', size: [380, 1470] }, doc: 'frontend/menu.md', desc: '服务端渲染模板，浏览器根据合并后的配置加载菜单、路由与视图。' },
  ];

  const sidebarEl = document.getElementById('sidebar');
  const mainEl = document.getElementById('main');
  const progressEl = document.getElementById('scroll-progress');
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform);

  let currentDocPath = '';
  let tocObserver = null;
  let traceTimers = [];
  const schemaState = { search: true, price: true, status: true };

  if (window.marked) marked.setOptions({ gfm: true, breaks: false });

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const diagramNo = (i) => String(i + 1).padStart(2, '0');
  const slugify = (t) => t.trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fa5$-]/g, '');

  /* ---------- Theme ---------- */
  const THEME_KEY = 'elpis-theme-v2';
  function applyTheme(theme, persist = false) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); }
      catch { /* Storage may be disabled. Keep the current tab usable. */ }
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#f2f6ff' : '#090d16';
    const label = document.getElementById('theme-label');
    if (label) label.textContent = theme === 'dark' ? '浅色' : '深色';
  }
  let theme = 'dark';
  try { theme = localStorage.getItem(THEME_KEY) || theme; }
  catch { /* Default when browser storage is blocked. */ }
  applyTheme(theme);

  /* ---------- Scroll progress ---------- */
  window.addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    progressEl.style.width = h > 0 ? `${Math.min(100, (window.scrollY / h) * 100)}%` : '0';
  }, { passive: true });

  /* ---------- Sidebar ---------- */
  function renderSidebar() {
    const navLink = item => {
      const [name, term] = item.label.split(' · ');
      return `<a class="nav-link" href="#${item.path}" data-path="${item.path}">${name}${term ? `<span class="nav-tag">${term}</span>` : ''}</a>`;
    };
    const sectionIcons = {
      '开始使用': 'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1zM12 6v15',
      '业务能力': 'M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
      'AI 开发与维护': 'M10 3c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9zM19 2v6m-3-3h6',
      '传统应用开发': 'M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
      'AI 应用开发': 'M5 6h14v13H5zM9 10h6v5H9zM9 3v3m6-3v3M9 19v3m6-3v3M2 10h3m-3 5h3m14-5h3m-3 5h3',
      '实践教程': 'M9 3h6M10 3v6l-6 10q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
      '参考手册': 'M4 5q0-2 2-2h13v18H6a2 2 0 0 1 0-4h13M4 5v14M9 7h6m-6 4h4',
      '版本与社区': 'M3 4h18v13H10l-5 4v-4H3zM8 9h8m-8 4h4',
    };
    const groups = DOC_SECTIONS.map(s => {
      const history = s.items.filter(i => i.archive);
      return `<details class="nav-group"${s.open ? ' open' : ''}>
        <summary class="nav-group-title"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${sectionIcons[s.label]}"/></svg>${s.label}</summary>
        ${s.items.filter(i => !i.archive).map(navLink).join('')}
        ${history.length ? `<a class="nav-link" href="${REPO}/issues" target="_blank" rel="noopener">反馈问题 ↗</a>
          <details class="nav-archive"><summary>历史资料</summary>${history.map(navLink).join('')}</details>` : ''}
      </details>`;
    }).join('');

    const curTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    sidebarEl.innerHTML = `
      <div class="sidebar-head">
        <button type="button" class="side-search" id="side-search-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <span>搜索文档</span>
          <kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <button type="button" class="topbar-btn drawer-close" id="close-menu-btn" aria-label="关闭文档目录">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m5 5 14 14M19 5 5 19"/></svg>
        </button>
      </div>
      <nav class="sidebar-nav" aria-label="文档章节">${groups}
      </nav>
      <div class="sidebar-foot">
        <a href="./read/index.html" title="阅读静态版与 Markdown 原文" data-reader>静态阅读 ↗</a>
        <button type="button" class="theme-btn" id="theme-btn" aria-label="切换明暗主题">
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          <span id="theme-label">${curTheme === 'dark' ? '浅色' : '深色'}</span>
        </button>
      </div>`;
  }

  // Three snapshots from examples/stock/agent.js. The page never invokes a model or reads live inventory.
  const STOCK_RUNS = [
    { title: '拒绝访问', granted: false, answer: '已完成', note: '服务端拒绝了请求。助手仍然声称完成。' },
    { title: '获准读取', granted: true, answer: '已完成', verdict: 'answer-mismatch', note: '查到了 7 件，回答却漏掉了数量。' },
    { title: '修复回答', granted: true, answer: 'A1 库存 7', verdict: 'passed', note: '同样的授权和查询，修复后答对了数量。' },
  ];

  function renderStock(index) {
    const run = STOCK_RUNS[index];
    const panel = document.getElementById('stock-evidence');
    const pass = run.verdict === 'passed';
    const read = run.granted;
    panel.innerHTML = `
      <dl>
        <div><dt>助手回答</dt><dd>“${run.answer}”</dd></div>
        <div><dt>服务端授权</dt><dd>${read ? '允许读取北仓' : '无北仓读取权限'}</dd></div>
        <div><dt>实际取数</dt><dd>${read ? '1 次 · A1 库存 7' : '0 次 · 未查询'}</dd></div>
      </dl>
      <div class="stock-result ${pass ? 'is-passed' : ''}">
        <strong>${pass ? '✓' : '!'} ${run.verdict ? 'Eval' : 'Skill'} · ${run.verdict || 'failed'}</strong>
        <span>${run.note}</span>
      </div>`;
    mainEl.querySelectorAll('[data-run]').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }

  function renderSchemaDemo() {
    const el = document.getElementById('schema-demo-body');
    if (!el) return;
    const rows = [
      { name: 'AI 智能客服 Pro', price: '¥ 299', status: '上架中', cls: 'pill-ok' },
      { name: '数据看板套件', price: '¥ 149', status: '待审核', cls: 'pill-warn' },
      { name: 'MCP 连接器引擎', price: '¥ 499', status: '上架中', cls: 'pill-ok' },
    ];
    el.innerHTML = `
      <div class="toggle-row">
        <button type="button" class="chip-toggle${schemaState.search ? ' on' : ''}" data-schema-toggle="search" aria-pressed="${schemaState.search}">searchOption 搜索栏</button>
        <button type="button" class="chip-toggle${schemaState.price ? ' on' : ''}" data-schema-toggle="price" aria-pressed="${schemaState.price}">price 价格列</button>
        <button type="button" class="chip-toggle${schemaState.status ? ' on' : ''}" data-schema-toggle="status" aria-pressed="${schemaState.status}">status 状态列</button>
      </div>
      ${schemaState.search ? `
        <div class="mock-search">
          <div class="mock-input">商品名称：输入关键词…</div>
          <div class="mock-btn">查询</div>
          <div class="mock-btn" style="background:rgba(56,189,248,.18);color:#38bdf8">+ 新增</div>
        </div>` : ''}
      <div class="table-wrap">
        <table class="mock-table">
          <thead><tr><th>商品名称</th>${schemaState.price ? '<th>价格</th>' : ''}${schemaState.status ? '<th>状态</th>' : ''}<th>操作</th></tr></thead>
          <tbody>
            ${rows.map((r) => `<tr><td>${r.name}</td>${schemaState.price ? `<td>${r.price}</td>` : ''}${schemaState.status ? `<td><span class="pill ${r.cls}">${r.status}</span></td>` : ''}<td style="color:#38bdf8">编辑 · 详情</td></tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function renderAgentDemo() {
    traceTimers.forEach(clearTimeout);
    traceTimers = [];
    const el = document.getElementById('agent-demo-body');
    if (!el) return;
    const steps = [
      { tag: 'guard', text: '输入安全检查通过（0 命中风险规则）', ms: '12ms' },
      { tag: 'plan', text: '检索近 7 天异常订单并汇总', ms: '184ms' },
      { tag: 'tool', cls: 'tool', text: 'query_orders({ days: 7, status: "failed" }) → 3 rows', ms: '96ms' },
      { tag: 'tool', cls: 'tool', text: 'retrieve({ query: "支付回调重试策略", topK: 2 })', ms: '142ms' },
      { tag: 'delta', text: '发现 3 笔超时订单，已关联文档 #doc-pay-04…', ms: '310ms' },
      { tag: 'done', cls: 'done', text: 'runId: tr_9f42a · 会话已提交', ms: '744ms' },
    ];
    el.innerHTML = `<div class="trace-list">${steps.map((s) => `<div class="trace-item"><span class="trace-tag ${s.cls || ''}">${s.tag}</span><span>${esc(s.text)}</span><span class="trace-ms">${s.ms}</span></div>`).join('')}</div>`;
    el.querySelectorAll('.trace-item').forEach((item, i) => {
      traceTimers.push(setTimeout(() => item.classList.add('show'), i * 200 + 80));
    });
  }

  function mountExamples(md) {
    const stock = md.querySelector('#stock-replay');
    if (stock) {
      stock.innerHTML = `
        <section class="stock-demo" aria-labelledby="stock-question">
          <div class="stock-heading"><strong>stock.read</strong><span>合成数据回放</span></div>
          <h2 id="stock-question">A1 还有多少库存？</h2>
          <div class="stock-switch" role="group" aria-label="切换运行记录">
            ${STOCK_RUNS.map((run, i) => `<button type="button" data-run="${i}" aria-controls="stock-evidence">${run.title}</button>`).join('')}
          </div>
          <div id="stock-evidence" aria-live="polite" aria-atomic="true"></div>
          <div class="stock-links"><a href="#guide/ai-maintenance.md#从库存例子开始">在本地复现 →</a>
            <a href="#guide/eval.md">查看验收标准 →</a></div>
        </section>`;
      renderStock(1);
    }
    if (md.querySelector('#schema-demo-body')) renderSchemaDemo();
    if (md.querySelector('#agent-demo-body')) renderAgentDemo();
  }

  const narrowLightbox = window.matchMedia('(max-width: 700px)');

  // At tablet widths the chapter menu can leave under 630px for an inline figure.
  const inlineDiagramMedia = narrowLightbox.media + ', (min-width: 861px) and (max-width: 1010px)';

  function diagramPicture(d, alt, lazy = false) {
    return `<picture style="--wide-ratio:${d.size.join('/')};--compact-ratio:${d.compact.size.join('/')}">
      <source media="${inlineDiagramMedia}" srcset="${d.compact.src}" width="${d.compact.size[0]}" height="${d.compact.size[1]}" />
      <img src="${d.src}" alt="${esc(alt)}" width="${d.size[0]}" height="${d.size[1]}"${lazy ? ' loading="lazy"' : ''} />
    </picture>`;
  }

  function renderGallery() {
    return `<section class="gallery" aria-labelledby="gallery-title">
      <h2 id="gallery-title">框架架构与运行流程</h2>
      ${DIAGRAMS.map((d, i) => `<figure id="fig-${d.id}">
        <figcaption>
          <a href="#${d.doc}">${diagramNo(i)} · ${d.title} →</a>
          ${d.demo ? `<a href="#guide/examples.md#${d.demo}">查看交互示例 →</a>` : ''}
          <p>${d.desc}</p>
        </figcaption>
        <button type="button" class="diagram-view" data-zoom="${d.id}" aria-label="放大查看${d.title}">
          ${diagramPicture(d, d.title, true)}
        </button>
      </figure>`).join('')}
    </section>`;
  }

  function renderHome() {
    const icon = paths => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
    const arrow = icon('<path d="M4 12h16m-6-6 6 6-6 6"/>');
    const copy = icon('<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v12h1"/>');
    mainEl.innerHTML = `
      <div class="home">
        <section class="hero">
          <div class="hero-copy">
            <a class="hero-badge" href="#changelog.md"><i></i><span>更新日志</span> ›</a>
            <h1>Elpis</h1>
            <p class="hero-sub">面向 AI 编程助手的全栈框架</p>
            <p class="hero-desc">用 Vue 和 NestJS 构建传统系统与 AI 应用。把业务规则、实现和测试连起来，让编程助手在改动前查清影响，改动后验证结果。</p>
            <div class="hero-actions">
              <a class="btn primary" href="#guide/quick-start.md">快速开始 ${arrow}</a>
              <a class="btn" href="#guide/collaboration.md">${icon('<path d="M21 12a9 9 0 0 1-13 8L3 21l1-5A9 9 0 1 1 21 12Z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>')}用 Codex 做项目</a>
            </div>
            <div class="install"><code>${installCommand}</code><button type="button" data-copy="${installCommand}" aria-label="复制安装命令">${copy}</button></div>
            ${window.ELPIS_PREVIEW && !legacyGuide ? '<a href="#guide/upgrade-3.0.md#发布前试装">试装本地归档 →</a>' : ''}
          </div>
          <a class="hero-art" href="#index.md#fig-architecture">
            <img width="560" height="434" src="assets/elpis-stack.svg" alt="" />
            <span>查看框架架构 ${arrow}</span>
          </a>
        </section>
        <div class="home-content">
          <a class="preview-link" href="#guide/codex-3.1.md"><strong>从模板开始</strong> 预览 Web 或离线 Agent 项目，跑通第一条测试 →</a>
          <section aria-labelledby="path-title">
            <h2 id="path-title">你想从哪里开始？</h2>
            <div class="paths">
              <a href="#guide/capability.md">
                ${icon('<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M6 8v8m12-7c0 6-12 2-12 8"/>')}
                <h3>维护已有项目</h3><p>从一个业务操作入手，找到规则、调用方和相关测试。</p>${arrow}
              </a>
              <a href="#guide/quick-start.md">
                ${icon('<rect x="2" y="3" width="20" height="18" rx="3"/><path d="M2 8h20M6 5.5h.01M9 5.5h.01M10 12l-3 2.5 3 2.5m4-5 3 2.5-3 2.5"/>')}
                <h3>新建全栈应用</h3><p>从空目录做一个能调用接口的页面，无需模型密钥。</p>${arrow}
              </a>
              <a href="#ai/overview.md">
                ${icon('<rect x="4" y="7" width="16" height="14" rx="4"/><path d="M12 7V3H9M1 13v3m22-3v3M9 12v2m6-2v2m-5 3h4"/>')}
                <h3>给应用增加 Agent</h3><p>把已有服务接入 Skill，让 Agent 在用户权限内执行任务。</p>${arrow}
              </a>
            </div>
          </section>

          <section class="maintenance-guide" aria-labelledby="maintenance-title">
            <div>
              <h2 id="maintenance-title">用 AI 开发与维护</h2>
              <p>用 <a href="#guide/capability.md">Capability</a> 描述一项业务。需要让服务与 Skill 复用授权和执行逻辑时，通过 <a href="#guide/core.md">Core</a> 显式绑定。</p>
              <a href="#guide/whats-new.md">查看开发与维护工具 →</a>
            </div>
            <div class="tools">${MAINTENANCE.map(item => `<a href="#${item.path}"><strong>${item.label.split(' · ')[1]}</strong>${item.detail}${arrow}</a>`).join('')}</div>
          </section>

          ${renderGallery()}

          <section class="first-page">
            <h2>验证第一个页面</h2>
            <p>按<a href="#guide/quick-start.md">快速开始</a>建好应用后，在应用目录打开两个终端。先启动 Vite，等 9002 就绪后在第二个终端启动服务。</p>
            <div class="steps">
              <div><span>终端 1</span><code>npm run build:dev</code><button type="button" data-copy="npm run build:dev" aria-label="复制前端命令">${copy}</button></div>
              <div><span>终端 2</span><code>npm run dev</code><button type="button" data-copy="npm run dev" aria-label="复制服务端命令">${copy}</button></div>
              <div><span>浏览器</span><code>http://127.0.0.1:8080/</code><button type="button" data-copy="http://127.0.0.1:8080/" aria-label="复制首页地址">${copy}</button></div>
            </div>
            <p>把名字改成 Mina，点击「打招呼」。检查接口响应和页面是否都显示 <strong>Hello, Mina</strong>。</p>
          </section>
          <footer>
            <span>Elpis · MIT</span>
            ${legacyGuide ? '<a href="#guide/upgrade-2.2.md">升级指南</a>' : '<a href="#guide/upgrade-3.0.md">升级与回退</a>'}
            <a href="#guide/ai-maintenance.md">无密钥实践</a>
            <a href="${REPO}" target="_blank" rel="noopener">GitHub ↗</a>
          </footer>
        </div>
      </div>`;
  }

  /* ---------- Markdown Docs ---------- */
  function enhanceMarkdown(container) {
    const used = new Map();
    container.querySelectorAll('h1, h2, h3').forEach((h) => {
      let id = slugify(h.textContent);
      const n = used.get(id) || 0;
      used.set(id, n + 1);
      if (n) id = `${id}-${n}`;
      h.id = id;
    });
    container.querySelectorAll('pre > code').forEach((code) => {
      const pre = code.parentElement;
      const lang = (code.className.match(/language-(\w+)/) || [])[1];
      const hlLang = lang === 'vue' ? 'xml' : lang;
      if (window.hljs && hlLang && hlLang !== 'text' && hljs.getLanguage(hlLang)) {
        code.innerHTML = hljs.highlight(code.textContent, { language: hlLang }).value;
        code.classList.add('hljs');
      }
      if (lang && lang !== 'text') {
        const tag = document.createElement('span');
        tag.className = 'code-lang'; tag.textContent = lang;
        pre.appendChild(tag);
      }
      const btn = document.createElement('button');
      btn.className = 'copy-btn'; btn.type = 'button'; btn.textContent = '复制';
      btn.dataset.copy = code.textContent;
      if (['guide/collaboration.md', 'guide/assistant.md', 'guide/codex-3.1.md'].includes(currentDocPath) && lang === 'text') {
        pre.classList.add('prompt');
        btn.textContent = '复制这段话';
        btn.dataset.copy = code.textContent.trimEnd();
      }
      pre.appendChild(btn);
    });
    container.querySelectorAll('table').forEach((table) => {
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });
    container.querySelectorAll('a[href^="http"]').forEach((a) => {
      // 随 npm 包分发的指南使用完整网址，站内阅读时保留当前版本。
      if (a.href.startsWith('https://fsiaonma.github.io/elpis/#') && resolveDocHref(currentDocPath, a.hash)) {
        a.setAttribute('href', a.hash);
      } else {
        a.target = '_blank'; a.rel = 'noopener';
      }
    });
  }

  function projectGuide(md, anchor) {
    md.classList.add('codex-guide');
    const exercises = md.querySelector('.exercises');
    if (exercises) showExercise(exercises, anchor);
    if (anchor) {
      const parent = document.getElementById(anchor)?.closest('details');
      if (parent) parent.open = true;
    }
    const steps = [...md.querySelectorAll(':scope > h2 + pre.prompt')];
    if (!steps.length) return;
    if (currentDocPath === 'guide/assistant.md') {
      const grid = document.createElement('div');
      grid.className = 'skill-grid';
      steps[0].previousElementSibling.before(grid);
      for (const pre of steps) {
        const title = pre.previousElementSibling;
        const result = pre.nextElementSibling;
        const card = document.createElement('section');
        const copy = pre.querySelector('button');
        copy.setAttribute('aria-label', '复制提示词 · ' + title.textContent);
        copy.textContent = '复制';
        title.append(copy);
        card.append(title, pre);
        if (result?.matches('p')) card.append(result);
        grid.append(card);
      }
      return;
    }
    const nav = document.createElement('nav');
    nav.className = 'project-steps';
    nav.setAttribute('aria-label', '项目步骤');
    for (const pre of steps) {
      const title = pre.previousElementSibling;
      const link = document.createElement('a');
      link.href = '#' + currentDocPath + '#' + title.id;
      link.textContent = title.textContent;
      nav.append(link);
      const copy = pre.querySelector('button');
      copy.setAttribute('aria-label', '复制提示词 · ' + title.textContent);
      copy.textContent = '复制';
      title.classList.add('project-step');
      title.append(copy);
    }
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'copy-btn';
    all.textContent = '复制全部四步';
    all.dataset.copy = steps.map(pre => pre.querySelector('code').textContent.trimEnd()).join('\n\n');
    nav.append(all);
    steps[0].previousElementSibling.before(nav);
  }

  // The static reader keeps all exercises. In the app the URL selects one.
  function showExercise(md, anchor) {
    const menu = md.querySelector('ul');
    const headings = [...md.querySelectorAll('h3')];
    const selected = headings.find(h => h.id === anchor) || headings[0];
    md.classList.add('practice');
    menu.classList.add('exercise-menu');
    for (const link of menu.querySelectorAll('a')) {
      if (decodeURIComponent(link.hash).endsWith('#' + selected.id)) link.setAttribute('aria-current', 'location');
    }
    for (const heading of headings) {
      const lesson = document.createElement('section');
      lesson.className = 'lesson';
      lesson.setAttribute('aria-labelledby', heading.id);
      lesson.hidden = heading !== selected;
      heading.before(lesson);
      lesson.append(heading);
      while (lesson.nextElementSibling && !lesson.nextElementSibling.matches('h2,h3')) {
        lesson.append(lesson.nextElementSibling);
      }
      for (const step of lesson.querySelectorAll('h4')) {
        const copy = step.nextElementSibling?.querySelector('.copy-btn');
        if (!copy) continue;
        copy.setAttribute('aria-label', '复制提示词 · ' + step.textContent);
        copy.textContent = '复制提示词';
        step.append(copy);
      }
    }
  }

  function renderToc(container, tocEl) {
    const heads = [...container.querySelectorAll('h2, h3')];
    if (heads.length < 2) { tocEl.style.display = 'none'; return; }
    tocEl.innerHTML = `<div class="toc-title">本页目录</div>` + heads.map((h) =>
      `<a href="#${currentDocPath}#${h.id}" data-anchor="${h.id}" class="${h.tagName === 'H3' ? 'lv3' : ''}">${esc(h.textContent)}</a>`
    ).join('');
    if (tocObserver) tocObserver.disconnect();
    const links = new Map([...tocEl.querySelectorAll('a')].map((a) => [a.dataset.anchor, a]));
    tocObserver = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.remove('active'));
          links.get(e.target.id)?.classList.add('active');
        }
      });
    }, { rootMargin: '0px 0px -70% 0px' });
    heads.forEach((h) => tocObserver.observe(h));
  }

  function renderPager(path) {
    const idx = READING_ORDER.findIndex((d) => d.path === path);
    if (idx < 0) return '<nav class="doc-pager"><a href="#index.md">← 返回框架总览</a><a href="#guide/upgrade-3.0.md">当前升级指南 →</a></nav>';
    const prev = READING_ORDER[idx - 1];
    const next = READING_ORDER[idx + 1];
    return `<nav class="doc-pager">
      ${prev ? `<a class="prev" href="#${prev.path}"><small>← 上一篇</small>${prev.label}</a>` : '<span></span>'}
      ${next ? `<a class="next" href="#${next.path}"><small>下一篇 →</small>${next.label}</a>` : ''}
    </nav>`;
  }

  function resolveDocHref(fromPath, href) {
    if (!href || /^(https?:|mailto:|tel:)/.test(href)) return null;
    let pathPart = '', anchor = null;
    if (href.startsWith('#')) {
      const body = decodeURIComponent(href.slice(1));
      const mdIdx = body.indexOf('.md');
      if (mdIdx < 0) return null;
      pathPart = body.slice(0, mdIdx + 3);
      const after = body.slice(mdIdx + 3);
      if (after.startsWith('#')) anchor = after.slice(1);
    } else {
      const hashIdx = href.indexOf('#');
      pathPart = (hashIdx >= 0 ? href.slice(0, hashIdx) : href).split('?')[0];
      if (hashIdx >= 0) anchor = href.slice(hashIdx + 1);
    }
    if (!pathPart.endsWith('.md')) return null;
    let path = pathPart;
    if (!href.startsWith('#') || pathPart.includes('..')) {
      const fromDir = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : '';
      const parts = fromDir ? fromDir.split('/') : [];
      for (const seg of pathPart.split('/')) {
        if (!seg || seg === '.') continue;
        if (seg === '..') parts.pop(); else parts.push(seg);
      }
      path = parts.join('/');
    }
    return window.DOCS_BUNDLE?.[path] != null ? { path, anchor } : null;
  }

  function scrollToAnchor(anchor) {
    const target = anchor && document.getElementById(anchor);
    if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function loadDoc(path, anchor) {
    closeLightbox();
    closeSearch();
    toggleMenu(false);
    sidebarEl.querySelectorAll('.nav-link[data-path]').forEach(link => {
      const active = link.dataset.path === path;
      link.classList.toggle('active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
        link.closest('.nav-group').open = true;
        const archive = link.closest('.nav-archive');
        if (archive) archive.open = true;
        const nav = link.closest('nav');
        const y = link.getBoundingClientRect().top - nav.getBoundingClientRect().top;
        if (y < 0 || y + link.offsetHeight > nav.clientHeight - 24) nav.scrollTop += y - nav.clientHeight / 2;
      } else link.removeAttribute('aria-current');
    });

    if (tocObserver) tocObserver.disconnect();
    traceTimers.forEach(clearTimeout);
    traceTimers = [];
    const reader = sidebarEl.querySelector('[data-reader]');
    if (reader) reader.href = './read/index.html#' + path;
    document.querySelector('.site-tools [lang=en]').href = './en/index.html' +
      (window.ELPIS_ENGLISH?.includes(path) ? '#' + path : '');
    if (path === HOME) {
      if (currentDocPath !== HOME) renderHome();
      currentDocPath = HOME;
      document.title = 'Elpis · 面向 AI 编程助手的全栈框架';
      scrollToAnchor(anchor);
      return;
    }

    currentDocPath = path;
    const bundle = window.DOCS_BUNDLE;
    if (!bundle || bundle[path] == null) {
      mainEl.innerHTML = `<div class="status">文档未找到或未打包。在仓库根目录执行 <code>npm run docs:build</code></div>`;
      return;
    }
    const meta = FLAT_DOCS.find((d) => d.path === path);
    mainEl.innerHTML = `
      <div class="doc-wrap">
        <article class="doc-card">
          ${meta ? `<div class="doc-breadcrumb">${meta.section} / <b>${meta.label}</b></div>` : ''}
          ${window.ELPIS_PREVIEW ? `<div class="release-note">v${esc(window.ELPIS_VERSION)} 待发布 · npm 默认安装已发布版本。
            ${legacyGuide ? '<a href="#guide/upgrade-2.2.md#发布前试装">查看试装步骤 →</a>'
              : '<a href="#guide/upgrade-3.0.md#发布前试装">查看试装步骤 →</a>'}</div>` : ''}
          <div class="markdown-body" id="md"></div>
          ${renderPager(path)}
        </article>
        <aside class="toc" id="toc"></aside>
      </div>`;
    const md = document.getElementById('md');
    if (!window.marked) {
      const raw = document.createElement('pre');
      raw.textContent = bundle[path];
      md.append(raw);
      return;
    }
    md.innerHTML = marked.parse(bundle[path]);
    enhanceMarkdown(md);
    if (path === 'guide/collaboration.md') {
      // Preserve the original link to the chapter title.
      md.querySelector('h1').id = '如何与-ai-协作';
    }
    for (const img of md.querySelectorAll('img')) {
      const figure = DIAGRAMS.find(d => d.src === img.getAttribute('src'));
      if (figure) (img.closest('picture') || img).outerHTML = diagramPicture(figure, img.alt);
    }
    mountExamples(md);
    const aliases = ANCHORS[path];
    if (aliases && Object.hasOwn(aliases, anchor)) {
      anchor = aliases[anchor];
      if (path === 'changelog.md' && document.getElementById(anchor)) {
        const note = document.createElement('p');
        note.className = 'release-note';
        note.innerHTML = '你从 3.0 预发布记录进入。下方为正式版对应章节。<a href="' + REPO + '/blob/v3.0.0/CHANGELOG.md" target="_blank" rel="noopener noreferrer">查阅当时的变更记录 ↗</a>';
        document.getElementById(anchor).after(note);
      }
    }
    if (path === 'guide/collaboration.md' || path === 'guide/assistant.md') {
      projectGuide(md, anchor);
      document.getElementById('toc').hidden = true;
    } else renderToc(md, document.getElementById('toc'));
    document.title = `${meta?.label ?? path} · Elpis`;
    scrollToAnchor(anchor);
  }

  function handleRoute() {
    if (document.getElementById('guide-shell')?.hidden) {
      toggleMenu(false);
      closeSearch();
      closeLightbox();
      return;
    }
    let raw;
    try { raw = decodeURIComponent(location.hash.slice(1)); }
    catch { raw = ''; }
    let [path, anchor] = raw.includes('.md') ? raw.split('#') : [HOME, raw];
    if (path === HOME && Object.hasOwn(HOME_TARGETS, anchor)) {
      [path, anchor] = HOME_TARGETS[anchor].split('#');
    }
    // These walkthroughs used to live in the assistant setup chapter.
    if (path === 'guide/assistant.md' && ['在空目录创建员工管理系统','创建-ai-简历分析应用','在新会话增加推荐','根据用户反馈排错'].includes(anchor)) {
      path = 'guide/collaboration.md';
      if (anchor === '在空目录创建员工管理系统') anchor = '创建项目';
    }
    loadDoc(path, anchor);
  }

  function toggleMenu(open) {
    document.body.classList.toggle('nav-open', open);
    document.getElementById('menu-btn').setAttribute('aria-expanded', String(open));
  }

  function dismissMenu() {
    toggleMenu(false);
    document.getElementById('menu-btn').focus({ preventScroll: true });
  }

  async function copyText(btn) {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      if (btn.classList.contains('copied')) return;
      const old = btn.innerHTML;
      btn.classList.add('copied');
      btn.textContent = '已复制';
      setTimeout(() => { btn.innerHTML = old; btn.classList.remove('copied'); }, 1200);
    } catch {
      window.prompt('请手动复制', btn.dataset.copy);
    }
  }

  /* ---------- Lightbox ---------- */
  const lbEl = document.getElementById('lightbox');
  const lbImg = document.getElementById('lb-img');
  const lbFrame = document.getElementById('lb-frame');
  const lbTitle = document.getElementById('lb-title');
  const lbCount = document.getElementById('lb-count');
  const lbDoc = document.getElementById('lb-doc');
  let lbIdx = -1;

  function showLightbox(i) {
    lbIdx = (i + DIAGRAMS.length) % DIAGRAMS.length;
    const d = DIAGRAMS[lbIdx];
    const image = narrowLightbox.matches ? d.compact : d;
    lbImg.src = image.src; lbImg.alt = d.title;
    lbFrame.style.setProperty('--ar', String(image.size[0] / image.size[1]));
    lbFrame.scrollTo(0, 0);
    lbTitle.textContent = d.title;
    lbCount.textContent = `${diagramNo(lbIdx)} / ${DIAGRAMS.length}`;
    lbDoc.href = `#${d.doc}`;
  }
  narrowLightbox.addEventListener('change', () => {
    if (lbEl.classList.contains('open')) showLightbox(lbIdx);
  });
  function openLightbox(id) {
    const i = DIAGRAMS.findIndex((d) => d.id === id);
    if (i < 0) return;
    showLightbox(i);
    lbEl.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    if (!lbEl.classList.contains('open')) return;
    lbEl.classList.remove('open');
    document.body.style.overflow = '';
  }
  lbEl.addEventListener('click', (e) => {
    if (e.target.closest('#lb-prev')) return showLightbox(lbIdx - 1);
    if (e.target.closest('#lb-next')) return showLightbox(lbIdx + 1);
    if (e.target.closest('#lb-frame')) return;
    if (e.target.closest('.lightbox-bar') && !e.target.closest('#lb-close, #lb-doc')) return;
    closeLightbox();
  });

  /* ---------- Search Modal ---------- */
  const searchModal = document.getElementById('search-modal');
  const searchInput = document.getElementById('search-input');
  const searchResults = document.getElementById('search-results');
  let searchIdx = 0;
  let searchItems = [];

  function runSearch(q) {
    const term = q.trim().toLowerCase();
    const bundle = window.DOCS_BUNDLE || {};
    if (!term) {
      searchItems = READING_ORDER.slice(0, 8).map((d) => ({ ...d, snippet: '' }));
    } else {
      const hits = [];
      for (const d of READING_ORDER) {
        const raw = (bundle[d.path] || '').replace(/[`#>*_\[\]()]/g, ' ');
        const ti = (d.label + ' ' + (d.keywords || '')).toLowerCase().indexOf(term);
        const bi = raw.toLowerCase().indexOf(term);
        if (ti >= 0 || bi >= 0) {
          let snippet = '';
          if (bi >= 0) {
            const start = Math.max(0, bi - 28);
            const slice = raw.slice(start, start + 110).replace(/\s+/g, ' ');
            const re = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
            snippet = (start > 0 ? '…' : '') + esc(slice).replace(re, (m) => `<mark>${m}</mark>`) + '…';
          }
          hits.push({ ...d, score: ti >= 0 ? 0 : 1, snippet });
        }
      }
      hits.sort((a, b) => a.score - b.score);
      searchItems = hits.slice(0, 12);
    }
    searchIdx = 0;
    if (!searchItems.length) {
      searchResults.innerHTML = `<div class="search-empty">没有找到与 “${esc(q)}” 相关的文档</div>`;
      return;
    }
    searchResults.innerHTML = searchItems.map((it, i) => `
      <a class="search-item${i === 0 ? ' active' : ''}" href="#${it.path}">
        <div class="search-item-title"><span>${esc(it.label)}</span><span class="search-item-sec">${it.section}</span></div>
        ${it.snippet ? `<div class="search-item-snippet">${it.snippet}</div>` : ''}
      </a>`).join('');
  }
  function openSearch() {
    toggleMenu(false);
    searchModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    searchInput.value = '';
    runSearch('');
    setTimeout(() => searchInput.focus(), 10);
  }
  function closeSearch() {
    if (!searchModal.classList.contains('open')) return;
    searchModal.classList.remove('open');
    document.body.style.overflow = '';
  }
  searchModal.addEventListener('click', (e) => {
    if (e.target === searchModal || e.target.closest('.search-item, .search-close')) closeSearch();
  });
  searchInput.addEventListener('input', () => runSearch(searchInput.value));

  document.addEventListener('keydown', (e) => {
    if (document.getElementById('guide-shell')?.hidden) return;
    if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
      return dismissMenu();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      searchModal.classList.contains('open') ? closeSearch() : openSearch();
      return;
    }
    if (searchModal.classList.contains('open')) {
      if (e.key === 'Escape') return closeSearch();
      if (!searchItems.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        searchIdx = (searchIdx + (e.key === 'ArrowDown' ? 1 : -1) + searchItems.length) % searchItems.length;
        searchResults.querySelectorAll('.search-item').forEach((el, i) => el.classList.toggle('active', i === searchIdx));
        searchResults.querySelector('.search-item.active')?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        location.hash = searchItems[searchIdx].path;
        closeSearch();
      }
      return;
    }
    if (lbEl.classList.contains('open')) {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') showLightbox(lbIdx - 1);
      else if (e.key === 'ArrowRight') showLightbox(lbIdx + 1);
    }
  });

  /* ---------- Delegated Clicks ---------- */
  mainEl.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) return copyText(copyBtn);

    const run = e.target.closest('[data-run]');
    if (run) return renderStock(Number(run.dataset.run));

    const st = e.target.closest('[data-schema-toggle]');
    if (st) {
      schemaState[st.dataset.schemaToggle] = !schemaState[st.dataset.schemaToggle];
      renderSchemaDemo();
      document.querySelector(`[data-schema-toggle="${st.dataset.schemaToggle}"]`).focus({ preventScroll: true });
      return;
    }
    if (e.target.closest('#replay-trace')) return renderAgentDemo();

    const zoomBtn = e.target.closest('[data-zoom]');
    if (zoomBtn) return openLightbox(zoomBtn.dataset.zoom);

    const link = e.target.closest('a');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const parsed = resolveDocHref(currentDocPath, link.getAttribute('href'));
    if (!parsed) return;
    e.preventDefault();
    const previous = location.hash;
    location.hash = parsed.anchor ? `${parsed.path}#${parsed.anchor}` : parsed.path;
    if (previous === location.hash) handleRoute();
  });

  sidebarEl.addEventListener('click', (e) => {
    if (e.target.closest('#close-menu-btn')) return dismissMenu();
    if (e.target.closest('#side-search-btn')) return openSearch();
    if (e.target.closest('#theme-btn')) {
      const cur = document.documentElement.getAttribute('data-theme');
      return applyTheme(cur === 'dark' ? 'light' : 'dark', true);
    }
    const link = e.target.closest('[data-path]');
    if (!link) return;
    e.preventDefault();
    location.hash = link.dataset.path;
    toggleMenu(false);
  });

  document.getElementById('menu-btn')?.addEventListener('click', () => toggleMenu(!document.body.classList.contains('nav-open')));
  document.getElementById('mobile-search-btn')?.addEventListener('click', openSearch);
  document.getElementById('backdrop')?.addEventListener('click', dismissMenu);
  window.addEventListener('hashchange', handleRoute);

  renderSidebar();
  document.getElementById('guide-shell').addEventListener('guide-ready', handleRoute, { once: true });
})();
