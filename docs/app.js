(() => {
  const HOME = 'index.md';
  const REPO = 'https://github.com/fsiaonma/elpis';
  const DOC_SECTIONS = [
    {
      key: 'guide', label: '开始',
      items: [
        { path: 'index.md', label: '介绍' },
        { path: 'guide/quick-start.md', label: '快速开始' },
        { path: 'guide/structure.md', label: '项目结构与扫描约定' },
        { path: 'guide/config.md', label: '配置' },
        { path: 'guide/dev-deploy.md', label: '开发与部署' },
      ],
    },
    {
      key: 'server', label: '服务端',
      items: [
        { path: 'server/pipeline.md', label: '请求链路与错误码' },
        { path: 'server/controller.md', label: 'Module 与 Controller' },
        { path: 'server/service.md', label: 'Service 与 Provider' },
        { path: 'server/job.md', label: '一次性任务 Job' },
        { path: 'server/dto.md', label: 'DTO 与参数校验' },
        { path: 'server/auth.md', label: '鉴权与 Guard' },
        { path: 'server/builtin-api.md', label: '内置接口' },
      ],
    },
    {
      key: 'frontend', label: '前端',
      items: [
        { path: 'frontend/entry.md', label: '页面入口与 boot' },
        { path: 'frontend/model.md', label: 'model 与 project' },
        { path: 'frontend/menu.md', label: '菜单与视图类型' },
        { path: 'frontend/schema-view.md', label: 'schema-view' },
        { path: 'frontend/schema-table.md', label: 'schema-table' },
        { path: 'frontend/schema-search-bar.md', label: 'schema-search-bar' },
        { path: 'frontend/schema-form.md', label: 'schema-form' },
        { path: 'frontend/components.md', label: '动态组件' },
        { path: 'frontend/curl.md', label: '$curl 请求' },
        { path: 'frontend/extension.md', label: '扩展点总览' },
      ],
    },
    {
      key: 'ai', label: 'AI Agent', ai: true,
      items: [
        { path: 'ai/overview.md', label: '总览' },
        { path: 'ai/llm.md', label: 'LLM 接入' },
        { path: 'ai/agent.md', label: 'Agent' },
        { path: 'ai/skill.md', label: 'Skill' },
        { path: 'ai/tool.md', label: 'Tool' },
        { path: 'ai/mcp.md', label: 'MCP 接入' },
        { path: 'ai/rag.md', label: 'RAG 知识库' },
        { path: 'ai/memory.md', label: '记忆与多轮' },
        { path: 'ai/multi-agent.md', label: '多 Agent 协作' },
        { path: 'ai/guardrail.md', label: 'Guardrail' },
        { path: 'ai/trace-eval.md', label: 'Trace 与 Eval' },
        { path: 'ai/api.md', label: 'HTTP 与流式接口' },
      ],
    },
  ];
  const FLAT_DOCS = DOC_SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.label, key: s.key })));

  const DIAGRAMS = [
    { id: 'architecture', group: '全局', title: '整体架构', src: 'assets/architecture.svg', size: [1200, 660], doc: 'guide/structure.md', desc: '业务仓库只写模块、页面、配置与 Agent；框架提供运行时与通用组件；基础设施按需接入。' },
    { id: 'boot', group: '全局', title: '启动与构建', src: 'assets/boot-flow.svg', size: [1200, 540], doc: 'guide/dev-deploy.md', desc: 'serverStart() 合并配置、扫描并装配模块；frontendBuild() 收集页面入口、生成模板。' },
    { id: 'pipeline', group: '服务端', title: '请求链路', src: 'assets/request-pipeline.svg', size: [1200, 380], doc: 'server/pipeline.md', desc: '签名、鉴权、项目隔离、参数校验依次通过后才进入 Controller，失败返回固定错误码。' },
    { id: 'schema', group: '前端', title: 'Schema 到页面', src: 'assets/schema-flow.svg', size: [1200, 520], doc: 'frontend/schema-view.md', desc: '字段用 JSON Schema 描述，声明出现在表格、搜索栏或表单里，页面与接口约定随之确定。' },
    { id: 'inherit', group: '前端', title: 'model 与 project 继承', src: 'assets/model-inherit.svg', size: [1200, 380], doc: 'frontend/model.md', desc: 'model 定义模板，project 按 key 覆盖、新增或保留，一份配置派生出多个项目。' },
    { id: 'render', group: '前端', title: '页面渲染流程', src: 'assets/page-render.svg', size: [1200, 500], doc: 'frontend/menu.md', desc: '服务端只渲染一个模板；菜单、路由和视图类型全部来自合并后的项目配置。' },
    { id: 'loop', group: 'AI Agent', title: 'Agent 运行循环', src: 'assets/agent-loop.svg', size: [1200, 560], doc: 'ai/overview.md', desc: 'plan → execute → observe 循环，Guardrail 在前，Memory 与 Trace 贯穿全程。' },
    { id: 'runtime', group: 'AI Agent', title: 'AI 运行时分层', src: 'assets/ai-runtime.svg', size: [1200, 620], doc: 'ai/overview.md', desc: '接入、编排、能力、存储四层；模型、Embedding、Chunker、向量库都可以替换。' },
    { id: 'tools', group: 'AI Agent', title: '工具体系与 MCP', src: 'assets/tool-registry.svg', size: [600, 470], doc: 'ai/tool.md', desc: 'Skill、内置工具、业务工具和任意语言的 MCP Server，对 Agent 来说都只是一个名字。' },
    { id: 'rag', group: 'AI Agent', title: 'RAG 知识库', src: 'assets/rag-flow.svg', size: [600, 470], doc: 'ai/rag.md', desc: '文档切分、向量化、入库；Agent 通过 retrieve 取回 topK 片段，按 docId 引用作答。' },
    { id: 'multi', group: 'AI Agent', title: '多 Agent 协作', src: 'assets/multi-agent.svg', size: [600, 470], doc: 'ai/multi-agent.md', desc: 'Supervisor 用 invoke_agent 委派 Worker，深度、环路与 Guardrail 在委派前检查。' },
    { id: 'stream', group: 'AI Agent', title: 'SSE 流式时序', src: 'assets/stream-sequence.svg', size: [600, 470], doc: 'ai/api.md', desc: 'plan、工具调用、观察逐步推送为 step 事件，最后是 delta 与 done。' },
  ];

  const ICONS = {
    server: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg>',
    table: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10"/></svg>',
    layers: '<svg viewBox="0 0 24 24"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg>',
    bot: '<svg viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 17h6"/></svg>',
    plug: '<svg viewBox="0 0 24 24"><path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 01-12 0V8zM12 18v4"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5z"/><path d="M8 7h7M8 11h5"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  };

  const sidebarEl = document.getElementById('sidebar');
  const mainEl = document.getElementById('main');
  const progressEl = document.getElementById('scroll-progress');
  const verEl = document.getElementById('nav-version');
  if (verEl && window.ELPIS_VERSION) verEl.textContent = `v${window.ELPIS_VERSION}`;
  if (!/Mac|iPhone|iPad/i.test(navigator.platform)) {
    const kbd = document.getElementById('search-kbd');
    if (kbd) kbd.textContent = 'Ctrl K';
  }

  let currentDocPath = '';
  let tocObserver = null;
  let canvasRaf = 0;
  let stageTimers = [];
  let activeDiagramId = DIAGRAMS[0].id;
  let activeDiagramGroup = '全部';

  if (window.marked) marked.setOptions({ gfm: true, breaks: false });

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const diagramNo = (i) => String(i + 1).padStart(2, '0');
  const hl = (code, lang) => {
    if (window.hljs && lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang }).value;
    }
    return esc(code);
  };
  const slugify = (t) => t.trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fa5$-]/g, '');

  function clearHomeEffects() {
    if (canvasRaf) { cancelAnimationFrame(canvasRaf); canvasRaf = 0; }
    stageTimers.forEach(clearTimeout);
    stageTimers = [];
  }

  /* ---------- Theme ---------- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('elpis-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#f8fafc' : '#05070c';
  }
  applyTheme(localStorage.getItem('elpis-theme') || 'dark');
  document.getElementById('theme-btn')?.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });

  /* ---------- Scroll progress ---------- */
  window.addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    progressEl.style.width = h > 0 ? `${Math.min(100, (window.scrollY / h) * 100)}%` : '0';
  }, { passive: true });

  /* ---------- Sidebar ---------- */
  function renderSidebar() {
    sidebarEl.innerHTML = DOC_SECTIONS.map((s) => `
      <div class="nav-group">
        <div class="nav-group-title${s.ai ? ' ai' : ''}"><i></i>${s.label}</div>
        ${s.items.map((i) => `<a class="nav-link" href="#${encodeURIComponent(i.path)}" data-path="${i.path}">${i.label}</a>`).join('')}
      </div>`).join('');
  }

  /* ---------- Hero Canvas Particles ---------- */
  function initHeroCanvas(canvas) {
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = canvas.width = rect.width;
      h = canvas.height = rect.height;
    };
    resize();
    const count = Math.min(48, Math.max(20, Math.floor(w / 28)));
    const pts = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.6 + 0.8,
      c: Math.random() > 0.78 ? '249,115,22' : Math.random() > 0.45 ? '56,189,248' : '129,140,248',
    }));
    const onResize = () => resize();
    window.addEventListener('resize', onResize, { passive: true });

    const tick = () => {
      if (!document.body.contains(canvas)) {
        window.removeEventListener('resize', onResize);
        return;
      }
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.fillStyle = `rgba(${p.c},0.85)`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j];
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < 130) {
            ctx.strokeStyle = `rgba(148,163,184,${(1 - d / 130) * 0.16})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
      }
      canvasRaf = requestAnimationFrame(tick);
    };
    canvasRaf = requestAnimationFrame(tick);
  }

  /* ---------- Live Stage (Hero Workbench) ---------- */
  const schemaState = { search: true, price: true, status: true };
  let activeStageTab = 'schema';

  function renderStageBody() {
    stageTimers.forEach(clearTimeout);
    stageTimers = [];
    const body = document.getElementById('stage-body');
    const status = document.getElementById('stage-status');
    if (!body) return;

    if (activeStageTab === 'schema') {
      status.textContent = 'model/business/project/pdd.js · live';
      const code = `schema: {
  type: 'object',
  properties: {
    product_name: {
      type: 'string', label: '商品名称',
      tableOption: { width: 180 },${schemaState.search ? `\n      searchOption: { comType: 'input' },` : ''}
      createFormOption: { comType: 'input' }
    },${schemaState.price ? `\n    price: { type: 'number', label: '价格', tableOption: {} },` : ''}${schemaState.status ? `\n    status: { type: 'string', label: '状态', tableOption: {} },` : ''}
  }
}`;
      const rows = [
        { name: 'AI 智能客服 Pro', price: '¥ 299', status: '上架中', cls: 'pill-ok' },
        { name: '数据看板套件', price: '¥ 149', status: '待审核', cls: 'pill-warn' },
        { name: 'MCP 连接器引擎', price: '¥ 499', status: '上架中', cls: 'pill-ok' },
      ];
      body.innerHTML = `
        <div class="stage-pane">
          <div class="pane-label"><span>SCHEMA CONFIG</span><span>点击下方开关实时联动</span></div>
          <div class="toggle-row">
            <button type="button" class="chip-toggle${schemaState.search ? ' on' : ''}" data-schema-toggle="search">searchOption 搜索栏</button>
            <button type="button" class="chip-toggle${schemaState.price ? ' on' : ''}" data-schema-toggle="price">price 价格列</button>
            <button type="button" class="chip-toggle${schemaState.status ? ' on' : ''}" data-schema-toggle="status">status 状态列</button>
          </div>
          <pre class="pane-code"><code class="hljs">${hl(code, 'javascript')}</code></pre>
        </div>
        <div class="stage-pane">
          <div class="pane-label"><span>RENDERED SCHEMA-VIEW</span><span>Vue 3 + Element Plus</span></div>
          ${schemaState.search ? `
            <div class="mock-search">
              <div class="mock-input">商品名称：输入关键词…</div>
              <div class="mock-btn">查询</div>
              <div class="mock-btn" style="background:rgba(56,189,248,.18);color:#38bdf8">+ 新增商品</div>
            </div>` : ''}
          <table class="mock-table">
            <thead><tr><th>商品名称</th>${schemaState.price ? '<th>价格</th>' : ''}${schemaState.status ? '<th>状态</th>' : ''}<th>操作</th></tr></thead>
            <tbody>
              ${rows.map((r) => `<tr><td>${r.name}</td>${schemaState.price ? `<td>${r.price}</td>` : ''}${schemaState.status ? `<td><span class="pill ${r.cls}">${r.status}</span></td>` : ''}<td style="color:#38bdf8">编辑 · 详情</td></tr>`).join('')}
            </tbody>
          </table>
        </div>`;
      return;
    }

    if (activeStageTab === 'agent') {
      status.textContent = 'POST /api/ai/agents/project-assistant/stream · SSE';
      const code = `export default {
  name: 'project-assistant',
  model: 'default',
  skills: ['project-query'],
  tools: ['retrieve', 'query_orders', 'invoke_agent'],
  guardrails: ['input-safety'],
  prompt: '先检索真实业务数据，再给出结论与引用。',
} satisfies AgentDefinition;`;
      const steps = [
        { tag: 'guard', text: '输入安全检查通过（0 命中风险规则）', ms: '12ms' },
        { tag: 'plan', text: '拆解意图：检索近 7 天异常订单并生成汇总', ms: '184ms' },
        { tag: 'tool', cls: 'tool', text: 'query_orders({ days: 7, status: "failed" }) → 3 rows', ms: '96ms' },
        { tag: 'tool', cls: 'tool', text: 'retrieve({ query: "支付回调重试策略", topK: 2 })', ms: '142ms' },
        { tag: 'delta', text: '发现 3 笔超时订单，已关联文档 #doc-pay-04，建议重试…', ms: '310ms' },
        { tag: 'done', cls: 'done', text: 'traceId: tr_9f42a · tokens: 618 · 已写入 Trace', ms: '744ms' },
      ];
      body.innerHTML = `
        <div class="stage-pane">
          <div class="pane-label"><span>agents/project-assistant.ts</span><span>LangGraph Runtime</span></div>
          <pre class="pane-code"><code class="hljs">${hl(code, 'typescript')}</code></pre>
        </div>
        <div class="stage-pane">
          <div class="pane-label"><span>LIVE SSE TRACE</span><button type="button" class="replay-btn" id="replay-trace">↻ 重新运行</button></div>
          <div class="trace-list" id="trace-list">
            ${steps.map((s) => `<div class="trace-item"><span class="trace-tag ${s.cls || ''}">${s.tag}</span><span>${esc(s.text)}</span><span class="trace-ms">${s.ms}</span></div>`).join('')}
          </div>
        </div>`;
      const items = body.querySelectorAll('.trace-item');
      items.forEach((el, i) => stageTimers.push(setTimeout(() => el.classList.add('show'), i * 220 + 60)));
      return;
    }

    status.textContent = 'serverStart({ name: "MyApp" }) · convention-first';
    const tree = `my-app/
├── app/
│   ├── modules/        # *.module.ts 自动装配
│   └── pages/          # Vite 多页入口自动收集
├── model/              # model / project 继承配置
├── agents/             # Agent 声明自动注册
├── skills/             # Skill 函数扫描
├── config/             # default / local / beta / prod
└── server.js           # serverStart({ name: 'MyApp' })`;
    const logs = [
      { tag: 'BOOT', text: 'Merging config: default → local', ms: '8ms' },
      { tag: 'SCAN', text: 'Loaded 6 Nest modules from app/modules', ms: '42ms' },
      { tag: 'MODEL', text: 'Compiled 2 models → 5 project schemas', ms: '19ms' },
      { tag: 'AI', cls: 'tool', text: 'Registered 3 agents, 8 tools, 2 MCP servers', ms: '115ms' },
      { tag: 'READY', cls: 'done', text: 'Elpis listening on http://127.0.0.1:8080', ms: '184ms' },
    ];
    body.innerHTML = `
      <div class="stage-pane">
        <div class="pane-label"><span>CONVENTION LAYOUT</span><span>零样板注册</span></div>
        <pre class="pane-code">${esc(tree)}</pre>
      </div>
      <div class="stage-pane">
        <div class="pane-label"><span>STARTUP LOGS</span><span>NestJS 12 + Vite 8</span></div>
        <div class="trace-list">
          ${logs.map((l) => `<div class="trace-item show"><span class="trace-tag ${l.cls || ''}">${l.tag}</span><span>${esc(l.text)}</span><span class="trace-ms">${l.ms}</span></div>`).join('')}
        </div>
      </div>`;
  }

  /* ---------- Diagram Gallery ---------- */
  function renderDiagramGallery() {
    const groups = ['全部', '全局', '服务端', '前端', 'AI Agent'];
    const filtered = activeDiagramGroup === '全部' ? DIAGRAMS : DIAGRAMS.filter((d) => d.group === activeDiagramGroup);
    let idx = DIAGRAMS.findIndex((d) => d.id === activeDiagramId);
    if (idx < 0 || !filtered.some((d) => d.id === activeDiagramId)) {
      activeDiagramId = filtered[0].id;
      idx = DIAGRAMS.findIndex((d) => d.id === activeDiagramId);
    }
    const d = DIAGRAMS[idx];
    const isAi = d.group === 'AI Agent';
    return `
      <div class="diag-filters">
        ${groups.map((g) => `<button type="button" class="diag-filter${g === activeDiagramGroup ? ' active' : ''}" data-dg="${g}">${g}${g === '全部' ? ` (${DIAGRAMS.length})` : ''}</button>`).join('')}
      </div>
      <div class="diag-viewer">
        <div class="diag-viewer-head">
          <span class="diag-no${isAi ? ' ai' : ''}">${diagramNo(idx)}</span>
          <div class="diag-meta"><h3>${d.title}</h3><p>${d.desc}</p></div>
          <div class="diag-viewer-actions">
            <button type="button" class="diag-btn" data-diag-step="-1" aria-label="上一张">←</button>
            <button type="button" class="diag-btn" data-diag-step="1" aria-label="下一张">→</button>
            <button type="button" class="diag-btn" data-zoom="${d.id}">全屏放大</button>
            <a class="diag-btn" href="#${d.doc}">查看文档 ↗</a>
          </div>
        </div>
        <div class="diag-stage">
          <button type="button" class="diag-frame" data-zoom="${d.id}" aria-label="放大查看：${d.title}">
            <img src="${d.src}" alt="${d.title}" width="${d.size[0]}" height="${d.size[1]}" />
          </button>
        </div>
      </div>
      <div class="diag-thumbs">
        ${filtered.map((item) => {
          const i = DIAGRAMS.indexOf(item);
          return `<button type="button" class="diag-thumb${item.id === activeDiagramId ? ' active' : ''}${item.group === 'AI Agent' ? ' ai' : ''}" data-diag-id="${item.id}"><b>${diagramNo(i)}</b><span>${item.title}</span></button>`;
        }).join('')}
      </div>`;
  }

  /* ---------- Home ---------- */
  function renderHome() {
    clearHomeEffects();
    const features = [
      { icon: 'server', span: true, title: '约定式 NestJS 12 服务端', desc: '*.module.ts 自动扫描装配，内置 API 签名、DTO 参数校验、统一异常、多项目隔离与独立一次性任务 Job。', tags: ['NestJS 12', 'Express 5', 'class-validator', 'Job'], link: 'server/controller.md' },
      { icon: 'bot', span: true, ai: true, title: 'LangGraph Agent 运行时', desc: '开箱即用的 plan → execute → observe 编排循环，支持并行工具调用、Guardrail、线程记忆与 SSE 实时流式推送。', tags: ['LangGraph', 'SSE Stream', 'Multi-Agent', 'Trace'], link: 'ai/overview.md' },
      { icon: 'table', title: 'Schema 驱动中后台', desc: '一份 schemaConfig 生成搜索栏、分页表格、新增 / 编辑 / 详情抽屉，Ajv 校验同步生效。', link: 'frontend/schema-view.md' },
      { icon: 'layers', title: '多项目继承', desc: 'model 定义模板，project 按 key 覆盖与追加，一套代码服务多条业务线。', link: 'frontend/model.md' },
      { icon: 'plug', ai: true, title: 'MCP · Skill · Tool', desc: '本地函数、Nest 服务与 Python / Java / Go MCP Server 统一注册为工具。', link: 'ai/mcp.md' },
      { icon: 'book', ai: true, title: 'RAG 与多轮记忆', desc: '可插拔 Chunker、Embedding、file / Qdrant 向量库，threadId 驱动多轮上下文。', link: 'ai/rag.md' },
      { icon: 'shield', title: 'Guardrail 安全', desc: '关键词与正则规则拦截，同时作用于用户输入与子 Agent 委派链路。', link: 'ai/guardrail.md' },
      { icon: 'chart', title: 'Trace 与 Eval', desc: '每一步执行完整落盘可回放，配合用例断言做 prompt 与模型的回归评测。', link: 'ai/trace-eval.md' },
    ];

    const stacks = [
      '<b>NestJS</b> 12', '<b>Express</b> 5', '<b>Vue</b> 3', '<b>Vite</b> 8', '<b>Element Plus</b>',
      '<b>Pinia</b>', '<b>Ajv</b>', '<b>class-validator</b>', '<b>Knex</b>', '<b>LangGraph</b>',
      '<b>LangChain</b>', '<b>MCP</b>', '<b>Qdrant</b>', '<b>Zod</b>', '<b>log4js</b>',
    ];

    const schemaSnippet = `product_name: {
  type: 'string',
  label: '商品名称',
  maxLength: 20,
  tableOption: { width: 200 },
  searchOption: { comType: 'dynamicSelect', api: '/api/proj/enum' },
  createFormOption: { comType: 'input' },
}`;
    const agentSnippet = `export default {
  name: 'project-assistant',
  skills: ['project-query'],
  tools: ['retrieve', 'list_directory', 'invoke_agent'],
  prompt: '你是项目助手，先查询真实数据再回答。',
} satisfies AgentDefinition;`;

    mainEl.innerHTML = `
      <div class="home">
        <section class="hero">
          <canvas class="hero-canvas" id="hero-canvas" aria-hidden="true"></canvas>
          <div class="hero-grid" aria-hidden="true"></div>
          <div class="hero-glow" aria-hidden="true"></div>
          <div class="hero-inner">
            <a class="hero-badge" href="#server/job.md">
              <span class="dot"></span>
              <span>v${esc(window.ELPIS_VERSION || '2.1.5')} · 新增独立一次性任务 Job · NestJS 12 · Vue 3 · LangGraph</span>
            </a>
            <h1 class="hero-title">从配置到智能体<br/><span class="grad-text">一套全栈框架搞定</span></h1>
            <p class="hero-sub">Elpis 是面向企业中后台与 AI Agent 的约定式全栈框架。你只写业务模块、Schema 配置与 Agent，启动、扫描、构建、鉴权与编排全部交给框架。</p>
            <div class="hero-actions">
              <a class="btn btn-primary" href="#guide/quick-start.md">快速开始 →</a>
              <a class="btn btn-orange" href="#ai/overview.md">探索 AI Agent</a>
              <a class="btn btn-ghost" href="${REPO}" target="_blank" rel="noopener">GitHub 仓库</a>
            </div>
            <div class="hero-install">
              <span><b>$</b> npm install @fsiaonma/elpis</span>
              <button type="button" data-copy="npm install @fsiaonma/elpis">复制</button>
            </div>
          </div>

          <div class="stage-wrap reveal in">
            <div class="stage">
              <div class="stage-bar">
                <div class="stage-dots"><i></i><i></i><i></i></div>
                <div class="stage-tabs" role="tablist">
                  <button type="button" class="stage-tab active" data-stage="schema">01 · Schema 驱动</button>
                  <button type="button" class="stage-tab" data-stage="agent">02 · AI Agent 流式</button>
                  <button type="button" class="stage-tab" data-stage="boot">03 · 约定式启动</button>
                </div>
                <span class="stage-status" id="stage-status"></span>
              </div>
              <div class="stage-body" id="stage-body"></div>
            </div>
          </div>
        </section>

        <div class="container">
          <div class="metrics">
            <div class="metric reveal"><b data-count="0">0 <small>行</small></b><span>样板注册代码，约定目录自动扫描</span></div>
            <div class="metric reveal"><b data-count="1">1 <small>份</small></b><span>schemaConfig 生成完整 CRUD 页面</span></div>
            <div class="metric reveal"><b data-count="7">7 <small>类</small></b><span>Agent Step 全链路可观测</span></div>
            <div class="metric reveal"><b>∞</b><span>MCP 工具，任意语言即插即用</span></div>
          </div>
        </div>

        <section class="section">
          <div class="container">
            <div class="section-head reveal">
              <span class="eyebrow">FEATURES</span>
              <h2>服务端、前端、AI，<span class="grad-text">原生融为一体</span></h2>
              <p>三层能力统一约定、开箱即用，每一层都保留清晰的扩展点与替换接口。</p>
            </div>
            <div class="bento">
              ${features.map((f) => `
                <a class="spot-card bento-card reveal${f.span ? ' span-2' : ''}${f.ai ? ' is-ai' : ''}" href="#${f.link}">
                  <div class="bento-icon">${ICONS[f.icon]}</div>
                  <h3>${f.title}</h3>
                  <p>${f.desc}</p>
                  ${f.tags ? `<div class="bento-tags">${f.tags.map((t) => `<span>${t}</span>`).join('')}</div>` : ''}
                  <span class="bento-more">查看文档 →</span>
                </a>`).join('')}
            </div>
          </div>
        </section>

        <section class="section" style="padding-top:24px">
          <div class="container">
            <div class="split reveal">
              <div class="split-text">
                <span class="eyebrow">SCHEMA DRIVEN</span>
                <h2>写一份配置，生成整套中后台</h2>
                <p>用标准 JSON Schema 描述字段，再用 <code>tableOption</code>、<code>searchOption</code>、<code>createFormOption</code> 声明视图位置。表格、搜索、表单、详情自动生成，Ajv 校验同步生效。</p>
                <ul class="check">
                  <li>内置 input / select / dynamicSelect / dateRange 等常用控件</li>
                  <li>自定义表单控件、搜索控件与动态组件零侵入扩展</li>
                  <li>project 继承 model，按 key 覆盖适配多条业务线</li>
                </ul>
                <a class="btn btn-ghost" href="#frontend/schema-view.md">了解 schema-view →</a>
              </div>
              <div class="split-visual">
                <div class="code-window">
                  <div class="code-window-bar"><span>model/business/model.js</span><span>JSON Schema</span></div>
                  <pre><code class="hljs">${hl(schemaSnippet, 'javascript')}</code></pre>
                </div>
                <div class="flow-nodes">
                  <div class="flow-node"><b>schema-search-bar</b><span>动态枚举下拉与条件联动</span></div>
                  <div class="flow-node"><b>schema-table</b><span>分页、列配置与操作按钮</span></div>
                  <div class="flow-node"><b>schema-form</b><span>新增 / 编辑抽屉 + Ajv 校验</span></div>
                  <div class="flow-node"><b>model → project</b><span>一套模板派生 N 个子项目</span></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="section" style="padding-top:24px">
          <div class="container">
            <div class="split reverse reveal">
              <div class="split-text">
                <span class="eyebrow orange">AI NATIVE</span>
                <h2>Agent 就是一个声明式文件</h2>
                <p>声明 prompt、Skill 与 Tool，框架负责模型调用、并行工具执行、结果回填与 Trace 记录。MCP Server 启动即注册，<code>invoke_agent</code> 让多个 Agent 协同完成复杂任务。</p>
                <ul class="check orange">
                  <li>OpenAI 兼容模型一行配置，支持自定义 LLM Provider</li>
                  <li>同步与 SSE 流式接口，每个 Step 实时推送到前端</li>
                  <li>内置 Guardrail 安全拦截、线程记忆与 Eval 回归评测</li>
                </ul>
                <a class="btn btn-ghost" href="#ai/agent.md">阅读 Agent 文档 →</a>
              </div>
              <div class="split-visual">
                <div class="code-window">
                  <div class="code-window-bar"><span>agents/project-assistant.ts</span><span>AgentDefinition</span></div>
                  <pre><code class="hljs">${hl(agentSnippet, 'typescript')}</code></pre>
                </div>
                <div class="flow-nodes">
                  <div class="flow-node"><b>MCP &amp; Skill</b><span>Python / Go / Java 工具统一接入</span></div>
                  <div class="flow-node"><b>RAG 知识库</b><span>可插拔 Chunker / Embedding / Qdrant</span></div>
                  <div class="flow-node"><b>Multi-Agent</b><span>Supervisor 委派，深度与环路检测</span></div>
                  <div class="flow-node"><b>Trace &amp; Eval</b><span>全链路回放与自动化断言回归</span></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="section" id="diagrams">
          <div class="container">
            <div class="section-head reveal">
              <span class="eyebrow">ARCHITECTURE</span>
              <h2><span class="grad-text">${DIAGRAMS.length} 张架构图</span>，看懂全链路</h2>
              <p>按模块筛选切换，点击图面支持全屏高清放大与键盘左右翻页。</p>
            </div>
            <div class="reveal" id="diag-gallery">${renderDiagramGallery()}</div>
          </div>
        </section>

        <section class="section" style="padding-top:24px">
          <div class="container">
            <div class="section-head reveal">
              <span class="eyebrow">QUICK START</span>
              <h2>三步<span class="grad-text">跑起来</span></h2>
            </div>
            <div class="steps">
              <div class="spot-card step-card reveal">
                <span class="step-num">1</span>
                <h3>安装框架</h3>
                <p>在业务仓库安装依赖，或使用 npm link 本地联调。</p>
                <pre>npm install @fsiaonma/elpis<button class="copy-btn" type="button" data-copy="npm install @fsiaonma/elpis">复制</button></pre>
              </div>
              <div class="spot-card step-card reveal">
                <span class="step-num">2</span>
                <h3>编写入口</h3>
                <p>server.js 一行启动，modules 下直接写 Nest 模块。</p>
                <pre>serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
});<button class="copy-btn" type="button" data-copy="serverStart({&#10;  name: 'MyApp',&#10;  homePage: '/view/project-list',&#10;});">复制</button></pre>
              </div>
              <div class="spot-card step-card reveal">
                <span class="step-num">3</span>
                <h3>启动开发</h3>
                <p>前端 Vite HMR 热更新，服务端 tsc + nodemon。</p>
                <pre>npm run build:dev
npm run dev<button class="copy-btn" type="button" data-copy="npm run build:dev&#10;npm run dev">复制</button></pre>
              </div>
            </div>
          </div>
        </section>

        <section class="section" style="padding:24px 0 64px">
          <div class="container">
            <div class="marquee" aria-label="技术生态">
              <div class="marquee-track">
                ${[...stacks, ...stacks].map((s) => `<span class="stack-pill">${s}</span>`).join('')}
              </div>
            </div>
          </div>
        </section>

        <div class="container">
          <section class="cta reveal">
            <h2>现在就开始构建你的全栈应用</h2>
            <p>从一个接口、一个页面、一个 Agent 开始。</p>
            <div class="hero-actions" style="margin-top:0">
              <a class="btn btn-primary" href="#guide/quick-start.md">阅读快速开始 →</a>
              <a class="btn btn-ghost" href="#guide/structure.md">了解项目结构</a>
            </div>
          </section>
        </div>

        <footer class="footer">
          Elpis v${esc(window.ELPIS_VERSION || '')} · MIT License · <a href="${REPO}" target="_blank" rel="noopener">GitHub</a>
        </footer>
      </div>`;

    renderStageBody();
    initHeroCanvas(document.getElementById('hero-canvas'));

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.1 });
    mainEl.querySelectorAll('.reveal').forEach((el, i) => {
      if (!el.classList.contains('in')) el.style.transitionDelay = `${(i % 4) * 55}ms`;
      io.observe(el);
    });
  }

  /* ---------- Spotlight hover tracking ---------- */
  mainEl.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.spot-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  });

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
      pre.appendChild(btn);
    });
    container.querySelectorAll('a[href^="http"]').forEach((a) => {
      a.target = '_blank'; a.rel = 'noopener';
    });
  }

  function renderToc(container, tocEl) {
    const heads = [...container.querySelectorAll('h2, h3')];
    if (heads.length < 2) { tocEl.style.display = 'none'; return; }
    tocEl.innerHTML = `<div class="toc-title">本页目录</div>` + heads.map((h) =>
      `<a href="#" data-anchor="${h.id}" class="${h.tagName === 'H3' ? 'lv3' : ''}">${esc(h.textContent)}</a>`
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
    }, { rootMargin: '-80px 0px -70% 0px' });
    heads.forEach((h) => tocObserver.observe(h));
  }

  function renderPager(path) {
    const idx = FLAT_DOCS.findIndex((d) => d.path === path);
    if (idx < 0) return '';
    const prev = FLAT_DOCS[idx - 1];
    const next = FLAT_DOCS[idx + 1];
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
    if (!anchor) { window.scrollTo(0, 0); return; }
    requestAnimationFrame(() => {
      document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function updateNavHighlight(path, anchor) {
    const isHome = path === HOME;
    const meta = FLAT_DOCS.find((d) => d.path === path);
    document.querySelectorAll('.nav-link').forEach((l) => l.classList.toggle('active', l.dataset.path === path));
    document.querySelectorAll('.navbar-links a').forEach((a) => {
      const k = a.dataset.nav;
      const on = isHome ? (anchor === 'diagrams' ? k === 'diagrams' : k === 'home') : meta?.key === k;
      a.classList.toggle('active', Boolean(on));
    });
  }

  function loadDoc(path, anchor) {
    closeLightbox();
    closeSearch();
    const isHome = path === HOME;
    document.body.classList.toggle('is-home', isHome);
    updateNavHighlight(path, anchor);

    if (isHome) {
      if (currentDocPath !== HOME) renderHome();
      currentDocPath = HOME;
      document.title = 'Elpis · 企业级全栈应用框架';
      scrollToAnchor(anchor);
      return;
    }

    clearHomeEffects();
    currentDocPath = path;
    const bundle = window.DOCS_BUNDLE;
    if (!bundle || bundle[path] == null) {
      mainEl.innerHTML = `<div class="status">文档未找到或未打包。请在仓库根目录执行 <code>npm run docs:build</code></div>`;
      return;
    }
    const meta = FLAT_DOCS.find((d) => d.path === path);
    mainEl.innerHTML = `
      <div class="doc-wrap">
        <article class="doc-card">
          ${meta ? `<div class="doc-breadcrumb">${meta.section} / <b>${meta.label}</b></div>` : ''}
          <div class="markdown-body" id="md"></div>
          ${renderPager(path)}
        </article>
        <aside class="toc" id="toc"></aside>
      </div>`;
    const md = document.getElementById('md');
    md.innerHTML = marked.parse(bundle[path]);
    enhanceMarkdown(md);
    renderToc(md, document.getElementById('toc'));
    document.title = `${meta?.label ?? path} · Elpis`;
    scrollToAnchor(anchor);
  }

  function handleRoute() {
    const raw = decodeURIComponent(location.hash.replace(/^#/, ''));
    const mdIdx = raw.indexOf('.md');
    if (!raw || mdIdx < 0) { loadDoc(HOME, raw === 'diagrams' ? 'diagrams' : null); return; }
    const path = raw.slice(0, mdIdx + 3);
    const rest = raw.slice(mdIdx + 3);
    loadDoc(path, rest.startsWith('#') ? rest.slice(1) : null);
  }

  /* ---------- Copy ---------- */
  async function copyText(btn) {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      const old = btn.textContent;
      btn.textContent = '已复制 ✓';
      setTimeout(() => { btn.textContent = old; }, 1200);
    } catch {}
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
    lbImg.src = d.src; lbImg.alt = d.title;
    lbFrame.style.setProperty('--ar', String(d.size[0] / d.size[1]));
    lbTitle.textContent = d.title;
    lbCount.textContent = `${diagramNo(lbIdx)} / ${DIAGRAMS.length}`;
    lbDoc.href = `#${d.doc}`;
  }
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

  /* ---------- Command-K Search ---------- */
  const searchModal = document.getElementById('search-modal');
  const searchInput = document.getElementById('search-input');
  const searchResults = document.getElementById('search-results');
  let searchIdx = 0;
  let searchItems = [];

  function runSearch(q) {
    const term = q.trim().toLowerCase();
    const bundle = window.DOCS_BUNDLE || {};
    if (!term) {
      searchItems = FLAT_DOCS.slice(0, 8).map((d) => ({ ...d, snippet: '' }));
    } else {
      const hits = [];
      for (const d of FLAT_DOCS) {
        const raw = (bundle[d.path] || '').replace(/[`#>*_\[\]()]/g, ' ');
        const ti = d.label.toLowerCase().indexOf(term);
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
      <a class="search-item${i === 0 ? ' active' : ''}" href="#${it.path}" data-sidx="${i}">
        <div class="search-item-title"><span>${esc(it.label)}</span><span class="search-item-sec">${it.section}</span></div>
        ${it.snippet ? `<div class="search-item-snippet">${it.snippet}</div>` : ''}
      </a>`).join('');
  }
  function openSearch() {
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
  document.getElementById('search-btn')?.addEventListener('click', openSearch);
  searchModal.addEventListener('click', (e) => {
    if (e.target === searchModal) closeSearch();
    if (e.target.closest('.search-item')) closeSearch();
  });
  searchInput.addEventListener('input', () => runSearch(searchInput.value));

  document.addEventListener('keydown', (e) => {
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

    const stageTab = e.target.closest('[data-stage]');
    if (stageTab) {
      activeStageTab = stageTab.dataset.stage;
      mainEl.querySelectorAll('[data-stage]').forEach((t) => t.classList.toggle('active', t === stageTab));
      return renderStageBody();
    }

    const st = e.target.closest('[data-schema-toggle]');
    if (st) {
      schemaState[st.dataset.schemaToggle] = !schemaState[st.dataset.schemaToggle];
      return renderStageBody();
    }

    if (e.target.closest('#replay-trace')) return renderStageBody();

    const dg = e.target.closest('[data-dg]');
    if (dg) {
      activeDiagramGroup = dg.dataset.dg;
      document.getElementById('diag-gallery').innerHTML = renderDiagramGallery();
      return;
    }
    const did = e.target.closest('[data-diag-id]');
    if (did) {
      activeDiagramId = did.dataset.diagId;
      document.getElementById('diag-gallery').innerHTML = renderDiagramGallery();
      return;
    }
    const dstep = e.target.closest('[data-diag-step]');
    if (dstep) {
      const list = activeDiagramGroup === '全部' ? DIAGRAMS : DIAGRAMS.filter((d) => d.group === activeDiagramGroup);
      const cur = Math.max(0, list.findIndex((d) => d.id === activeDiagramId));
      activeDiagramId = list[(cur + Number(dstep.dataset.diagStep) + list.length) % list.length].id;
      document.getElementById('diag-gallery').innerHTML = renderDiagramGallery();
      return;
    }

    const zoomBtn = e.target.closest('[data-zoom]');
    if (zoomBtn) return openLightbox(zoomBtn.dataset.zoom);

    const tocLink = e.target.closest('.toc a');
    if (tocLink) {
      e.preventDefault();
      document.getElementById(tocLink.dataset.anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const link = e.target.closest('a');
    if (!link) return;
    const parsed = resolveDocHref(currentDocPath, link.getAttribute('href'));
    if (!parsed) return;
    e.preventDefault();
    location.hash = parsed.anchor ? `${parsed.path}#${parsed.anchor}` : parsed.path;
  });

  sidebarEl.addEventListener('click', (e) => {
    const link = e.target.closest('[data-path]');
    if (!link) return;
    e.preventDefault();
    location.hash = link.dataset.path;
    document.body.classList.remove('nav-open');
  });

  document.getElementById('menu-btn')?.addEventListener('click', () => document.body.classList.toggle('nav-open'));
  document.getElementById('backdrop')?.addEventListener('click', () => document.body.classList.remove('nav-open'));
  window.addEventListener('hashchange', handleRoute);

  renderSidebar();
  handleRoute();
})();
