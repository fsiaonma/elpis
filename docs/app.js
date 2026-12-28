(() => {
  const HOME = 'index.md';
  const legacyGuide = window.ELPIS_VERSION?.startsWith('2.');
  const installCommand = window.ELPIS_PREVIEW && !legacyGuide ? 'npm i @fsiaonma/elpis@2.2.0' : 'npm i @fsiaonma/elpis';
  const REPO = 'https://github.com/fsiaonma/elpis';
  const DOC_SECTIONS = [
    {
      label: '开始',
      items: [
        { path: 'index.md', label: '介绍' },
        { path: 'guide/ai-maintenance.md', label: 'AI 接手业务' },
        { path: 'guide/quick-start.md', label: '快速开始' },
        { path: 'guide/structure.md', label: '项目结构与扫描约定' },
        { path: 'guide/config.md', label: '配置' },
        { path: 'guide/dev-deploy.md', label: '开发与部署' },
      ],
    },
    {
      label: '前端',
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
      label: '服务端',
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
      label: 'AI Agent', ai: true,
      items: [
        { path: 'ai/overview.md', label: '总览' },
        { path: 'ai/llm.md', label: 'LLM 接入' },
        { path: 'ai/tool.md', label: 'Tool' },
        { path: 'ai/agent.md', label: 'Agent' },
        { path: 'ai/skill.md', label: 'Skill' },
        { path: 'ai/mcp.md', label: 'MCP 接入' },
        { path: 'ai/sandbox.md', label: 'Sandbox 受控执行' },
        { path: 'ai/rag.md', label: 'RAG 知识库' },
        { path: 'ai/memory.md', label: '记忆与多轮' },
        { path: 'ai/multi-agent.md', label: '多 Agent 协作' },
        { path: 'ai/guardrail.md', label: 'Guardrail' },
        { path: 'ai/trace-eval.md', label: 'Trace 与 Eval' },
        { path: 'ai/api.md', label: 'HTTP 与流式接口' },
      ],
    },
    {
      // harness: 在本组末尾追加静态 Demo 入口（不是 Markdown 页面，不进搜索与上下页）。
      label: '工程验证', harness: true,
      items: [
        { path: 'guide/benchmark-3.0.md', label: '3.0 工程基准' },
        { path: 'guide/harness-integration.md', label: '2.2 历史联动演示' },
      ],
    },
    {
      label: '版本',
      items: [
        { path: 'changelog.md', label: '更新日志' },
        { path: 'guide/upgrade-3.0.md', label: '3.0 试装与回退' },
        { path: 'guide/upgrade-2.2.md', label: '升级到 2.2.0' },
      ],
    },
  ];
  const FLAT_DOCS = DOC_SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.label })));

  const DIAGRAM_GROUPS = ['全局', '前端', '服务端', 'AI Agent'];
  const DIAGRAMS = [
    { id: 'architecture', group: '全局', title: '整体架构', src: 'assets/architecture.svg', size: [1200, 660], doc: 'guide/structure.md', desc: '业务仓库只写模块、页面、配置与 Agent；框架提供运行时与通用组件；基础设施按需接入。' },
    { id: 'boot', group: '全局', title: '启动与构建', src: 'assets/boot-flow.svg', size: [1200, 540], doc: 'guide/dev-deploy.md', desc: 'serverStart() 合并配置、扫描并装配模块；frontendBuild() 收集页面入口、生成模板，两条线在页面访问时汇合。' },
    { id: 'pipeline', group: '服务端', title: '请求链路', src: 'assets/request-pipeline.svg', size: [1200, 380], doc: 'server/pipeline.md', desc: '签名、鉴权、项目隔离、参数校验依次通过后才进入 Controller，每一环失败都有固定错误码。' },
    { id: 'schema', group: '前端', title: 'Schema 到页面', src: 'assets/schema-flow.svg', size: [1200, 520], doc: 'frontend/schema-view.md', desc: '字段用 JSON Schema 描述，再声明它出现在表格、搜索栏还是表单里，页面与接口约定随之确定。' },
    { id: 'inherit', group: '前端', title: 'model 与 project 继承', src: 'assets/model-inherit.svg', size: [1200, 380], doc: 'frontend/model.md', desc: 'model 定义模板，project 按 key 覆盖、新增或保留，一份配置派生出多个项目。' },
    { id: 'render', group: '前端', title: '页面渲染流程', src: 'assets/page-render.svg', size: [1200, 500], doc: 'frontend/menu.md', desc: '服务端只渲染一个模板；菜单、路由和视图类型全部来自合并后的项目配置。' },
    { id: 'loop', group: 'AI Agent', title: 'Agent 运行循环', src: 'assets/agent-loop.svg', size: [1200, 560], doc: 'ai/overview.md', desc: 'plan → execute → observe 循环，Guardrail 在前，Memory 与 Trace 贯穿全程。' },
    { id: 'runtime', group: 'AI Agent', title: 'AI 运行时分层', src: 'assets/ai-runtime.svg', size: [1200, 620], doc: 'ai/overview.md', desc: '接入、编排、能力、存储四层；模型、Embedding、Chunker、向量库都可以替换。' },
    { id: 'tools', group: 'AI Agent', title: '工具体系与 MCP', src: 'assets/tool-registry.svg', size: [600, 470], doc: 'ai/tool.md', desc: 'Skill、内置工具、业务注册的工具和任意语言的 MCP Server，对 Agent 来说都只是一个名字。' },
    { id: 'rag', group: 'AI Agent', title: 'RAG 知识库', src: 'assets/rag-flow.svg', size: [600, 470], doc: 'ai/rag.md', desc: '文档切分、向量化、入库；Agent 通过 retrieve 取回 topK 片段，按 docId 引用作答。' },
    { id: 'multi', group: 'AI Agent', title: '多 Agent 协作', src: 'assets/multi-agent.svg', size: [600, 470], doc: 'ai/multi-agent.md', desc: 'Supervisor 用 invoke_agent 委派 Worker，深度、环路与 Guardrail 在委派前检查。' },
    { id: 'stream', group: 'AI Agent', title: 'SSE 流式时序', src: 'assets/stream-sequence.svg', size: [600, 470], doc: 'ai/api.md', desc: 'plan、工具调用、观察逐步推送为 step 事件，最后是 delta 与 done。' },
  ];

  const PROJECT_LOGOS = {
    repomap: {
      from: '#2fd6b4', to: '#0a7f8f', glow: 'rgba(47,214,180,0.32)',
      mark: '<path d="M32 17 18 34M32 17l14 12M18 34l13 13M46 29 31 47M18 34l28-5" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity="0.75"/><circle cx="32" cy="17" r="6" fill="#fff"/><circle cx="18" cy="34" r="5" fill="#fff"/><circle cx="46" cy="29" r="5" fill="#fff"/><circle cx="31" cy="47" r="6" fill="#fff"/><circle cx="32" cy="17" r="2.4" fill="#0a7f8f"/><circle cx="31" cy="47" r="2.4" fill="#0a7f8f"/>',
    },
    'elpis-context': {
      from: '#ffb648', to: '#e8590c', glow: 'rgba(255,182,72,0.32)',
      mark: '<rect x="14" y="13" width="30" height="38" rx="5" fill="#fff"/><circle cx="21.5" cy="22.5" r="2.2" fill="#e8590c"/><circle cx="21.5" cy="31" r="2.2" fill="#e8590c"/><circle cx="21.5" cy="39.5" r="2.2" fill="#e8590c"/><path d="M27 22.5h11M27 31h8M27 39.5h5" stroke="#f08a24" stroke-width="2.6" stroke-linecap="round"/><circle cx="42" cy="41" r="8" fill="#b8400a"/><circle cx="41" cy="40" r="3.6" fill="none" stroke="#fff" stroke-width="2.4"/><path d="m43.8 42.8 3 3" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>',
    },
    'elpis-rag': {
      from: '#40c057', to: '#1b7f46', glow: 'rgba(64,192,87,0.32)',
      mark: '<path d="M32 11l1.8 4.2L38 17l-4.2 1.8L32 23l-1.8-4.2L26 17l4.2-1.8Z" fill="#ffe066"/><path d="M14 27.5c0-2 1.6-3.5 3.6-3.5 5.4 0 10.6 1.8 14.4 5v20.5c-3.8-3-9-4.5-14.4-4.5-2 0-3.6-1.5-3.6-3.5Z" fill="#fff"/><path d="M50 27.5c0-2-1.6-3.5-3.6-3.5-5.4 0-10.6 1.8-14.4 5v20.5c3.8-3 9-4.5 14.4-4.5 2 0 3.6-1.5 3.6-3.5Z" fill="#fff" opacity="0.86"/><path d="M32 29v20.5" stroke="#1b7f46" stroke-width="2.4" stroke-linecap="round"/><path d="M19.5 32.5c2.8.3 5.4 1 7.6 2M19.5 38.5c2.8.3 5.4 1 7.6 2M44.5 32.5c-2.8.3-5.4 1-7.6 2M44.5 38.5c-2.8.3-5.4 1-7.6 2" stroke="#1b7f46" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>',
    },
    'elpis-sandbox': {
      from: '#818cf8', to: '#3730a3', glow: 'rgba(129,140,248,0.32)',
      mark: '<path d="M32 11 50 21.5v21L32 53 14 42.5v-21Z M14 21.5 32 32l18-10.5M32 32v21" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>',
    },
    'elpis-eval': {
      from: '#d966ff', to: '#7c2ae8', glow: 'rgba(217,102,255,0.32)',
      mark: '<rect x="14" y="34" width="9" height="16" rx="3.2" fill="#fff" opacity="0.72"/><rect x="27.5" y="26" width="9" height="24" rx="3.2" fill="#fff" opacity="0.88"/><rect x="41" y="18" width="9" height="32" rx="3.2" fill="#fff"/><path d="m16.5 26 11-7 15.5-5.5" fill="none" stroke="#ffe066" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="43.5" cy="13.5" r="3.4" fill="#ffe066"/>',
    },
    'elpis-observe-platform': {
      from: '#334155', to: '#0f172a', glow: 'rgba(94,234,212,0.28)', border: true,
      mark: '<path d="M14 21h36M14 33h36M14 45h36" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.16"/><path d="M15 43 26 29l9 8 14-18" fill="none" stroke="#5eead4" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="15" cy="43" r="3.2" fill="#fff"/><circle cx="26" cy="29" r="3.2" fill="#fff"/><circle cx="35" cy="37" r="3.2" fill="#fff"/><circle cx="49" cy="19" r="3.8" fill="#5eead4"/>',
    },
    'resume-studio': {
      from: '#8b7bff', to: '#4a32d4', glow: 'rgba(139,123,255,0.34)',
      mark: '<rect x="17" y="12" width="26" height="36" rx="5" fill="#fff"/><circle cx="25.5" cy="22" r="3.6" fill="#6a55ea"/><path d="M32.5 20.5h6M32.5 24.5h4M22 31.5h16M22 37h10" stroke="#6a55ea" stroke-width="2.6" stroke-linecap="round"/><circle cx="43" cy="45" r="9" fill="#ffc94d"/><path d="m38.8 45.2 3 3 5.4-6" fill="none" stroke="#3b2aa8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    'ai-radar': {
      from: '#ff7d9c', to: '#c81e5b', glow: 'rgba(255,125,156,0.34)',
      mark: '<circle cx="32" cy="32" r="18" fill="none" stroke="#fff" stroke-width="2.8"/><circle cx="32" cy="32" r="10" fill="none" stroke="#fff" stroke-width="2.6" opacity="0.6"/><path d="M32 32 44.7 19.3A18 18 0 0 1 50 32Z" fill="#fff" opacity="0.45"/><path d="M32 32 44.7 19.3" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><circle cx="32" cy="32" r="3" fill="#fff"/><circle cx="23" cy="39" r="3" fill="#ffe27a"/>',
    },
    'elpis-fitroom': {
      from: '#ff9f6b', to: '#e85d4c', glow: 'rgba(255,159,107,0.34)',
      mark: '<path d="M17 32V23l15-11 15 11v9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><rect x="24" y="32" width="16" height="13" rx="2" fill="#fff" opacity="0.92"/><path d="M28 37h8M28 41h5" stroke="#e85d4c" stroke-width="2" stroke-linecap="round"/><rect x="36" y="34" width="8" height="6" rx="1.2" fill="#ffe066"/>',
    },
    'elpis-wayplay': {
      from: '#3b9eff', to: '#1d6fd4', glow: 'rgba(59,158,255,0.32)',
      mark: '<path d="M15 44c9-15 13-23 17-29 4 6 8 14 17 29" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><circle cx="21" cy="38" r="4" fill="#fff"/><circle cx="41" cy="24" r="4" fill="#ffe066"/><circle cx="46" cy="44" r="3.5" fill="#fff"/>',
    },
    'elpis-careermap': {
      from: '#34d399', to: '#0f766e', glow: 'rgba(52,211,153,0.32)',
      mark: '<path d="M16 46h14V34h10V22h8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="46" r="4" fill="#fff"/><circle cx="30" cy="34" r="3.6" fill="#fff" opacity="0.9"/><circle cx="40" cy="22" r="3.6" fill="#fff" opacity="0.9"/><circle cx="48" cy="22" r="4.4" fill="#ffe066"/>',
    },
    'elpis-playlab': {
      from: '#a855f7', to: '#6366f1', glow: 'rgba(168,85,247,0.34)',
      mark: '<rect x="15" y="38" width="4" height="12" rx="2" fill="#fff"/><rect x="23" y="30" width="4" height="20" rx="2" fill="#fff"/><rect x="31" y="34" width="4" height="16" rx="2" fill="#fff"/><circle cx="44" cy="22" r="9" fill="#fff" opacity="0.92"/><path d="m40 22 3.5 2.8 5.5-6.5" fill="none" stroke="#6366f1" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    },
    'elpis-lens': {
      from: '#41e0d6', to: '#8f7bff', glow: 'rgba(65,224,214,0.32)',
      mark: '<ellipse cx="32" cy="47" rx="21" ry="6.5" fill="none" stroke="#fff" stroke-width="1.5" opacity="0.28"/><ellipse cx="32" cy="42.5" rx="17" ry="5.2" fill="none" stroke="#fff" stroke-width="1.5" opacity="0.5"/><circle cx="32" cy="28" r="15" fill="none" stroke="#fff" stroke-width="5"/><circle cx="32" cy="28" r="5.5" fill="#fff"/><path d="M44.5 15.5 50 10M19.5 15.5 14 10" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/><circle cx="51.5" cy="8.5" r="2.6" fill="#ffe066"/><circle cx="12.5" cy="8.5" r="2.6" fill="#fff"/>',
    },
  };

  function renderProjectLogo(key) {
    const l = PROJECT_LOGOS[key];
    const id = `plogo-${key}`;
    return `<svg class="eco-icon" viewBox="0 0 64 64" aria-hidden="true" style="--glow:${l.glow}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${l.from}"/><stop offset="1" stop-color="${l.to}"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#${id})"${l.border ? ' stroke="rgba(148,163,184,0.45)" stroke-width="1.5"' : ''}/>${l.mark}</svg>`;
  }

  const ECOSYSTEM_GROUPS = [
    {
      title: 'AI 应用',
      dot: 'ora',
      projects: [
        { logo: 'resume-studio', name: '智能简历分析', en: 'Resume Studio', href: 'https://fsiaonma.github.io/elpis-demo/' },
        { logo: 'elpis-fitroom', name: '小屋沙盘', en: 'FitRoom', href: 'https://fsiaonma.github.io/elpis-fitroom/' },
        { logo: 'elpis-wayplay', name: '途演行程规划', en: 'Wayplay', href: 'https://fsiaonma.github.io/elpis-wayplay/' },
        { logo: 'elpis-careermap', name: '职途职业沙盘', en: 'Careermap', href: 'https://fsiaonma.github.io/elpis-careermap/' },
        { logo: 'elpis-playlab', name: '万物互动实验室', en: 'Playlab', href: 'https://fsiaonma.github.io/elpis-playlab/' },
        { logo: 'elpis-rag', name: '智能知识问答', en: 'Elpis RAG', href: 'https://fsiaonma.github.io/elpis-rag/' },
        { logo: 'ai-radar', name: 'AI 资讯雷达', en: 'AI Radar', href: 'https://fsiaonma.github.io/elpis-radar/' },
        { logo: 'elpis-lens', name: '体验之镜', en: 'Elpis Lens', href: 'https://fsiaonma.github.io/elpis-lens/' },
      ],
    },
    {
      title: 'Elpis 内置 Harness',
      dot: 'sky',
      harness: true,
      projects: [
        { logo: 'repomap', name: '调用关系', en: 'RepoMap', href: '#guide/ai-maintenance.md#变更前查影响' },
        { logo: 'elpis-context', name: '业务依据', en: 'Context', href: '#guide/ai-maintenance.md#从库存例子开始' },
        { logo: 'elpis-sandbox', name: '受控执行', en: 'Sandbox', href: '#ai/sandbox.md' },
        { logo: 'elpis-eval', name: '回归评测', en: 'Eval', href: '#ai/trace-eval.md' },
        { logo: 'elpis-observe-platform', name: '运行记录', en: 'Observe', href: '#guide/ai-maintenance.md#排查助手说成功但没有结果' },
      ],
    },
  ];

  /* ---------- 内置 Harness 及历史演示 ---------- */
  // 静态交互 Demo 在 docs/harness/ 下，中英两个入口都是相对地址；指南文档打包后才显示指南链接。
  const HARNESS_DEMO = 'harness/index.html';
  const HARNESS_GUIDE = 'guide/benchmark-3.0.md';
  const HARNESS_ENTRY_CSS = `
.harness-entry {
  display: flex; align-items: center; gap: 18px; flex-wrap: wrap;
  margin-top: 14px; padding: 14px 16px; border-radius: 14px;
  background: linear-gradient(120deg, rgba(94, 163, 255, 0.12), rgba(124, 140, 255, 0.08));
  border: 1px solid var(--border-strong);
}
.harness-entry-text { flex: 1 1 320px; min-width: 0; }
.harness-entry-tag {
  display: inline-flex; align-items: center; gap: 6px; padding: 2px 9px; border-radius: 999px;
  font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em;
  color: var(--amber); background: rgba(255, 184, 77, 0.12); border: 1px solid rgba(255, 184, 77, 0.32);
}
.harness-entry-tag i { width: 6px; height: 6px; border-radius: 50%; background: var(--amber); }
.harness-entry strong { display: block; margin-top: 8px; font-size: 16px; font-weight: 800; color: var(--text); }
.harness-entry strong span { margin-left: 8px; font-size: 12.5px; font-weight: 600; font-family: var(--font-mono); color: var(--muted); }
.harness-entry p { margin: 4px 0 0; font-size: 13px; line-height: 1.65; color: var(--text-2); }
.harness-entry-flow { display: flex; flex-wrap: wrap; gap: 4px 8px; margin: 10px 0 0; padding: 0; list-style: none; }
.harness-entry-flow li { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; color: var(--text-2); }
.harness-entry-flow li b { font-weight: 700; color: var(--text); }
.harness-entry-flow li + li::before { content: "→"; margin-right: 3px; color: var(--muted); }
.harness-entry-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.harness-entry-actions .btn { height: 40px; padding: 0 18px; font-size: 13.5px; }
.harness-entry-guide { font-size: 13px; font-weight: 600; }
@media (max-width: 860px) {
  .harness-entry-actions { width: 100%; }
  .harness-entry-actions .btn { flex: 1; justify-content: center; }
}`;
  document.head.insertAdjacentHTML('beforeend', `<style id="harness-entry-style">${HARNESS_ENTRY_CSS}</style>`);

  function renderHarnessEntry() {
    const guide = window.DOCS_BUNDLE?.[HARNESS_GUIDE] != null
      ? `<a class="harness-entry-guide" href="#${HARNESS_GUIDE}">工程基准 →</a>` : '';
    return `
      <div class="harness-entry" id="harness-integration">
        <div class="harness-entry-text">
          <span class="harness-entry-tag"><i></i>随包示例 · 无需模型密钥</span>
          <strong>助手说查询完成，库存真的读到了吗？</strong>
          <p>用同一条库存规则检查普通服务和业务 Agent，在运行记录里区分拒绝和成功。</p>
          <ol class="harness-entry-flow" aria-label="五项内置能力">
            <li><b>RepoMap</b>找代码</li>
            <li><b>Context</b>找约定</li>
            <li><b>Sandbox</b>跑检查</li>
            <li><b>Observe</b>留记录</li>
            <li><b>Eval</b>比前后</li>
          </ol>
        </div>
        <div class="harness-entry-actions">
          <a class="btn btn-primary" href="#guide/ai-maintenance.md">查看验收步骤 →</a>
          ${guide}
        </div>
      </div>`;
  }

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
  const isMac = /Mac|iPhone|iPad/i.test(navigator.platform);

  let currentDocPath = '';
  let tocObserver = null;
  let canvasRaf = 0;
  let traceTimers = [];
  const schemaState = { search: true, price: true, status: true };

  if (window.marked) marked.setOptions({ gfm: true, breaks: false });

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const diagramNo = (i) => String(i + 1).padStart(2, '0');
  const isAiDiagram = (d) => d.group === 'AI Agent';
  const hl = (code, lang) => (window.hljs && lang && hljs.getLanguage(lang)) ? hljs.highlight(code, { language: lang }).value : esc(code);
  const slugify = (t) => t.trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/\s+/g, '-').replace(/[^\w\u4e00-\u9fa5$-]/g, '');

  function clearHomeEffects() {
    if (canvasRaf) { cancelAnimationFrame(canvasRaf); canvasRaf = 0; }
    traceTimers.forEach(clearTimeout);
    traceTimers = [];
  }

  /* ---------- Theme ---------- */
  const THEME_KEY = 'elpis-theme-v2';
  function applyTheme(theme, persist = false) {
    document.documentElement.setAttribute('data-theme', theme);
    if (persist) localStorage.setItem(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#f2f6ff' : '#05070c';
    const label = document.getElementById('theme-label');
    if (label) label.textContent = theme === 'dark' ? '浅色' : '深色';
  }
  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');

  /* ---------- Scroll progress ---------- */
  window.addEventListener('scroll', () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    progressEl.style.width = h > 0 ? `${Math.min(100, (window.scrollY / h) * 100)}%` : '0';
  }, { passive: true });

  /* ---------- Sidebar ---------- */
  function renderSidebar() {
    const ver = window.ELPIS_VERSION ? `v${window.ELPIS_VERSION}` : '';
    const groups = DOC_SECTIONS.map((s) => `
      <div class="nav-group">
        <div class="nav-group-title${s.ai ? ' ai' : ''}"><i></i>${s.label}</div>
        ${s.items.map((i) => `<a class="nav-link" href="#${encodeURIComponent(i.path)}" data-path="${i.path}">${i.label}</a>`).join('')}
        ${s.harness ? `<a class="nav-link" href="${HARNESS_DEMO}#/zh">2.2 演示（合成数据） →</a>` : ''}
      </div>`).join('');
    const curTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    sidebarEl.innerHTML = `
      <div class="sidebar-head">
        <a class="brand" href="#${HOME}" data-path="${HOME}">
          <img class="brand-logo" src="assets/favicon.svg" alt="Elpis" width="34" height="34" />
          <div class="brand-text"><strong>Elpis</strong><span>企业级全栈应用框架</span></div>
          ${ver ? `<span class="brand-version">${ver}</span>` : ''}
        </a>
        <button type="button" class="side-search" id="side-search-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <span>搜索文档…</span>
          <kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
      </div>
      <nav class="sidebar-nav">${groups}
      </nav>
      <div class="sidebar-foot">
        <a href="${REPO}" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61a3.18 3.18 0 0 0-1.33-1.76c-1.09-.74.08-.73.08-.73a2.52 2.52 0 0 1 1.84 1.24 2.56 2.56 0 0 0 3.5 1 2.56 2.56 0 0 1 .76-1.61c-2.67-.3-5.47-1.33-5.47-5.93a4.64 4.64 0 0 1 1.24-3.22 4.3 4.3 0 0 1 .12-3.18s1.01-.32 3.3 1.23a11.38 11.38 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23a4.3 4.3 0 0 1 .12 3.18 4.64 4.64 0 0 1 1.24 3.22c0 4.61-2.81 5.62-5.48 5.92a2.87 2.87 0 0 1 .82 2.23v3.3c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z"/></svg>
          GitHub ↗
        </a>
        <button type="button" class="theme-btn" id="theme-btn" aria-label="切换明暗主题">
          <svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
          <svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
          <span id="theme-label">${curTheme === 'dark' ? '浅色' : '深色'}</span>
        </button>
      </div>`;
  }

  /* ---------- Hero Canvas ---------- */
  function initHeroCanvas(canvas) {
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = canvas.width = r.width; h = canvas.height = r.height;
    };
    resize();
    const pts = Array.from({ length: Math.min(42, Math.max(18, Math.floor(w / 30))) }, () => {
      const pick = Math.random();
      return {
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.32, vy: (Math.random() - 0.5) * 0.32,
        r: Math.random() * 1.6 + 0.9,
        cDark: pick > 0.78 ? '255,122,0' : pick > 0.45 ? '94,163,255' : '129,140,248',
        cLight: pick > 0.84 ? '255,212,112' : '255,255,255',
      };
    });
    const onResize = () => resize();
    window.addEventListener('resize', onResize, { passive: true });
    const tick = () => {
      if (!document.body.contains(canvas)) { window.removeEventListener('resize', onResize); return; }
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.fillStyle = `rgba(${isLight ? p.cLight : p.cDark},${isLight ? 0.82 : 0.85})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j];
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < 120) {
            ctx.strokeStyle = isLight
              ? `rgba(255,255,255,${(1 - d / 120) * 0.24})`
              : `rgba(148,163,184,${(1 - d / 120) * 0.16})`;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
      }
      canvasRaf = requestAnimationFrame(tick);
    };
    canvasRaf = requestAnimationFrame(tick);
  }

  /* ---------- Hero Terminal Tabs ---------- */
  // All panes are rendered stacked in one grid cell, so the terminal keeps the
  // height of the tallest pane and does not jump when switching tabs.
  function renderHeroTerm(tab = 'boot') {
    const el = document.getElementById('hero-term-content');
    if (!el) return;
    if (!el.firstElementChild) {
      const code = `import { serverStart } from '@fsiaonma/elpis';

serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
});

// ✓ 自动扫描 dist/modules/**/*.module.js
// ✓ 加载 model/ 与分层配置
// ✓ 注册 dist/agents/、dist/skills/ 与已启用的 MCP`;
      const panes = {
        boot: `<pre><span class="t-dim">$</span> npm run dev

<span class="t-sky">[BOOT]</span>   Merging config: default → local          <span class="t-dim">8ms</span>
<span class="t-sky">[SCAN]</span>   Loaded 6 Nest modules from dist/modules <span class="t-dim">42ms</span>
<span class="t-sky">[MODEL]</span>  Compiled 2 models → 5 project schemas   <span class="t-dim">19ms</span>
<span class="t-ora">[AI]</span>     Registered 3 agents, 8 tools, 2 MCP    <span class="t-dim">115ms</span>
<span class="t-ok">[READY]</span>  Elpis listening on http://127.0.0.1:8080</pre>`,
        tree: `<pre><span class="t-sky">my-app/</span>
├── <span class="t-sky">app/</span>
│   ├── modules/     <span class="t-dim"># 编译后自动装配</span>
│   ├── <span class="t-ora">agents/</span>      <span class="t-dim"># Agent 声明</span>
│   ├── <span class="t-ora">skills/</span>      <span class="t-dim"># Skill 函数</span>
│   └── pages/       <span class="t-dim"># Vite 多页入口自动收集</span>
├── model/           <span class="t-dim"># model / project 继承配置</span>
├── config/          <span class="t-dim"># default / local / beta / prod</span>
└── <span class="t-ok">server.js</span>        <span class="t-dim"># 一行 serverStart() 启动</span></pre>`,
        entry: `<pre><code class="hljs">${hl(code, 'javascript')}</code></pre>`,
      };
      el.innerHTML = Object.entries(panes)
        .map(([key, html]) => `<div class="term-pane" data-pane="${key}">${html}</div>`)
        .join('');
    }
    el.querySelectorAll('.term-pane').forEach((pane) => {
      pane.classList.toggle('active', pane.dataset.pane === tab);
    });
  }

  /* ---------- Interactive Demos inside Split ---------- */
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
        <button type="button" class="chip-toggle${schemaState.search ? ' on' : ''}" data-schema-toggle="search">searchOption 搜索栏</button>
        <button type="button" class="chip-toggle${schemaState.price ? ' on' : ''}" data-schema-toggle="price">price 价格列</button>
        <button type="button" class="chip-toggle${schemaState.status ? ' on' : ''}" data-schema-toggle="status">status 状态列</button>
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
      { tag: 'plan', text: '拆解意图：检索近 7 天异常订单并汇总', ms: '184ms' },
      { tag: 'tool', cls: 'tool', text: 'query_orders({ days: 7, status: "failed" }) → 3 rows', ms: '96ms' },
      { tag: 'tool', cls: 'tool', text: 'retrieve({ query: "支付回调重试策略", topK: 2 })', ms: '142ms' },
      { tag: 'delta', text: '发现 3 笔超时订单，已关联文档 #doc-pay-04…', ms: '310ms' },
      { tag: 'done', cls: 'done', text: 'traceId: tr_9f42a · tokens: 618 · 已写入 Trace', ms: '744ms' },
    ];
    el.innerHTML = `<div class="trace-list">${steps.map((s) => `<div class="trace-item"><span class="trace-tag ${s.cls || ''}">${s.tag}</span><span>${esc(s.text)}</span><span class="trace-ms">${s.ms}</span></div>`).join('')}</div>`;
    el.querySelectorAll('.trace-item').forEach((item, i) => {
      traceTimers.push(setTimeout(() => item.classList.add('show'), i * 200 + 80));
    });
  }

  /* ---------- Diagrams (Original Full Layout) ---------- */
  function renderDiagram(id) {
    const index = DIAGRAMS.findIndex((d) => d.id === id);
    const d = DIAGRAMS[index];
    return `
      <figure class="diagram reveal${isAiDiagram(d) ? ' ai' : ''}" id="fig-${d.id}">
        <figcaption class="diagram-cap">
          <span class="diagram-no">${diagramNo(index)}</span>
          <div class="diagram-meta"><h3>${d.title}</h3><p>${d.desc}</p></div>
          <a class="diagram-doc" href="#${d.doc}">查看文档 →</a>
        </figcaption>
        <button type="button" class="diagram-view" data-zoom="${d.id}" aria-label="放大查看：${d.title}">
          <img src="${d.src}" alt="${d.title}" width="${d.size[0]}" height="${d.size[1]}" loading="lazy" />
        </button>
      </figure>`;
  }

  function renderFigMap() {
    return DIAGRAMS
      .map((d, index) => `<button type="button" class="fig-map-item${isAiDiagram(d) ? ' ai' : ''}" data-fig="fig-${d.id}"><span class="fig-map-top"><b>${diagramNo(index)}</b><span class="fig-map-tag">${d.group}</span></span><span class="fig-map-title">${d.title}</span></button>`)
      .join('');
  }

  /* ---------- Home (Original Structure + New Dark Style) ---------- */
  function renderHome() {
    clearHomeEffects();
    const features = [
      { icon: 'server', title: '约定式 Nest 服务端', desc: '*.module.ts 自动加载，内置签名、参数校验、统一异常、多项目隔离与独立 Job。', link: 'server/controller.md' },
      { icon: 'table', title: 'Schema 驱动中后台', desc: '一份 schemaConfig 生成搜索栏、分页表格、新增 / 编辑 / 详情抽屉。', link: 'frontend/schema-view.md' },
      { icon: 'layers', title: '多项目继承', desc: 'model 定义模板，project 按 key 覆盖与追加，一套代码服务多条业务线。', link: 'frontend/model.md' },
      { icon: 'bot', title: 'Agent 运行时', desc: '基于 LangGraph 的 plan → execute → observe 循环，并行工具调用。', link: 'ai/overview.md', orange: true },
      { icon: 'plug', title: 'MCP · Skill · Tool', desc: '本地函数、Nest 服务、Python / Java / Go MCP Server 统一成工具。', link: 'ai/mcp.md', orange: true },
      { icon: 'book', title: 'RAG 与记忆', desc: '可插拔 Chunker、Embedding、file / Qdrant 向量库，threadId 多轮记忆。', link: 'ai/rag.md', orange: true },
      { icon: 'shield', title: 'Guardrail 安全', desc: '关键词与正则拦截，同时作用于用户输入与子 Agent 委派。', link: 'ai/guardrail.md' },
      { icon: 'chart', title: 'Trace 与 Eval', desc: '每一步可回放，配合用例断言做 prompt 与模型的回归评测。', link: 'ai/trace-eval.md' },
    ];

    const schemaSnippet = `product_name: {
  type: 'string', label: '商品名称', maxLength: 10,
  tableOption: { width: 200 },
  searchOption: { comType: 'dynamicSelect', api: '/api/proj/product_enum/list' },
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
          <div class="hero-grid-inner">
            <div class="hero-copy">
              <div class="hero-badge">
                <i></i><strong>v${esc(window.ELPIS_VERSION || '')}${window.ELPIS_PREVIEW ? ' 待发布' : ''}</strong>
                <a href="#changelog.md">更新日志</a>
                ${legacyGuide ? '<a href="#guide/upgrade-2.2.md">升级指南 →</a>' : '<a href="#guide/upgrade-3.0.md">升级指南 →</a>'}
              </div>
              <h1>Elpis</h1>
              <p class="hero-sub">面向 AI 编程助手的全栈框架</p>
              <p class="hero-desc">让 AI 开发和维护传统系统与 AI 应用，查得到规则，追得到调用，改完能复验。</p>
              <div class="hero-actions">
                ${window.ELPIS_PREVIEW && !legacyGuide
                  ? '<a class="btn btn-primary" href="#guide/upgrade-3.0.md#发布前试装">试装本地归档 →</a>'
                  : '<a class="btn btn-primary" href="#guide/quick-start.md">快速开始 →</a>'}
                <a class="btn btn-orange" href="#guide/ai-maintenance.md">AI 接手指南</a>
                <a class="btn btn-ghost" href="${REPO}" target="_blank" rel="noopener">GitHub</a>
              </div>
              <div class="hero-install">
                <span><b>稳定版</b> ${installCommand}</span>
                <button type="button" data-copy="${installCommand}">复制</button>
              </div>
              <div class="hero-meta">
                <span><i></i>MIT 开源</span>
                <span><i></i>TypeScript 原生</span>
                <span><i></i>约定优于配置</span>
              </div>
            </div>
            <div class="hero-term-wrap">
              <div class="hero-term">
                <div class="term-bar">
                  <i></i><i></i><i></i>
                  <div class="term-tabs">
                    <button type="button" class="term-tab active" data-htab="boot">启动日志</button>
                    <button type="button" class="term-tab" data-htab="tree">目录约定</button>
                    <button type="button" class="term-tab" data-htab="entry">server.js</button>
                  </div>
                  <span class="term-badge">● READY</span>
                </div>
                <div class="term-content" id="hero-term-content"></div>
                <div class="term-foot">
                  <div><small>MODULES</small><b>6</b></div>
                  <div><small>SCHEMAS</small><b>2 → 5</b></div>
                  <div><small>AGENTS</small><b>3</b></div>
                  <div><small>MCP</small><b>2</b></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="incubated reveal in" aria-label="基于 Elpis 孵化的项目">
          <div class="incubated-head">
            <span class="incubated-eyebrow"><i></i>BUILT WITH ELPIS</span>
            <strong>Elpis 生态与孵化项目</strong>
            <span class="incubated-count">${ECOSYSTEM_GROUPS.reduce((n, g) => n + g.projects.length, 0)}</span>
            <span class="incubated-hint">查看应用示例和内置能力文档</span>
          </div>
          <div class="eco-groups">
            ${ECOSYSTEM_GROUPS.map((g) => `
              <div class="eco-group" style="--cols:${g.projects.length}">
                <div class="eco-group-title"><i class="pdot-${g.dot}"></i><span>${g.title}</span><b>${g.projects.length}</b></div>
                <div class="eco-list">
                  ${g.projects.map((p) => `
                    <a class="eco-item" href="${p.href}" ${g.harness ? '' : 'target="_blank" rel="noopener"'}>
                      ${renderProjectLogo(p.logo)}
                      <strong>${p.name}</strong>
                      <span>${p.en}</span>
                    </a>`).join('')}
                </div>
                ${g.harness ? renderHarnessEntry() : ''}
              </div>`).join('')}
          </div>
        </section>

        <section class="section">
          <div class="section-head reveal">
            <span class="eyebrow">FEATURES</span>
            <h2>一套框架，<em>覆盖从页面到智能体</em></h2>
            <p>服务端、前端、AI 三层能力开箱即用，每一层都留好了扩展点。</p>
          </div>
          <div class="features">
            ${features.map((f) => `
              <a class="spot-card feature reveal${f.orange ? ' is-ai' : ''}" href="#${f.link}">
                <div class="feature-icon${f.orange ? ' orange' : ''}">${ICONS[f.icon]}</div>
                <h3>${f.title}</h3>
                <p>${f.desc}</p>
                <span class="more">了解更多 →</span>
              </a>`).join('')}
          </div>
        </section>

        <div class="stats">
          <div class="stat reveal"><b>0 <small>行</small></b><span>注册代码，约定目录自动扫描</span></div>
          <div class="stat reveal"><b>1 <small>份</small></b><span>schemaConfig 生成完整 CRUD 页面</span></div>
          <div class="stat reveal"><b>7 <small>类</small></b><span>Agent Step 全链路可观测</span></div>
          <div class="stat reveal"><b>∞</b><span>MCP 工具，任意语言接入</span></div>
        </div>

        <section class="section section--tight">
          <div class="section-head reveal">
            <span class="eyebrow">DIAGRAMS</span>
            <h2><em>${DIAGRAMS.length} 张图</em>看懂 Elpis</h2>
            <p>架构、链路和流程都画成了图。点下面任意一项直接跳过去，点图片可以放大。</p>
          </div>
          <div class="fig-map reveal">${renderFigMap()}</div>
        </section>

        <section class="section section--tight">
          <div class="section-head reveal">
            <span class="eyebrow">ARCHITECTURE</span>
            <h2>清晰的<em>三层架构</em></h2>
            <p>业务仓库按约定组织代码，框架提供运行时、通用组件与 AI 能力，基础设施按需接入。</p>
          </div>
          ${renderDiagram('architecture')}
          ${renderDiagram('boot')}
        </section>

        <section class="section section--tight">
          <div class="section-head reveal">
            <span class="eyebrow">SERVER</span>
            <h2>一次请求的<em>完整旅程</em></h2>
            <p>签名、项目隔离、参数校验与统一异常由框架的全局中间层完成，Controller 里只剩业务逻辑。</p>
          </div>
          ${renderDiagram('pipeline')}
        </section>

        <section class="section">
          <div class="split">
            <div class="split-media reveal">
              <div class="demo-box">
                <div class="term-bar"><i></i><i></i><i></i><span>schema-view · 实时联动预览</span></div>
                <div class="demo-body" id="schema-demo-body"></div>
              </div>
            </div>
            <div class="split-text reveal">
              <span class="eyebrow">SCHEMA DRIVEN</span>
              <h2>写配置，而不是写页面</h2>
              <p>字段用标准 JSON Schema 描述，再用 <code>tableOption</code>、<code>searchOption</code>、<code>createFormOption</code> 声明它出现在哪里。表格、搜索、表单、详情全部自动生成，Ajv 校验同步生效。</p>
              <ul class="check">
                <li>内置 input / select / dynamicSelect / dateRange 等控件</li>
                <li>自定义表单控件、搜索控件、动态组件只需一个配置文件</li>
                <li>project 继承 model，多业务线差异化配置</li>
              </ul>
              <pre class="mini-code"><code class="hljs">${hl(schemaSnippet, 'javascript')}</code></pre>
            </div>
          </div>
        </section>

        <section class="section section--tight">
          <div class="section-head reveal">
            <span class="eyebrow">FROM CONFIG TO PAGE</span>
            <h2>配置如何<em>变成页面</em></h2>
            <p>从一份 schemaConfig，到多项目继承，再到浏览器里的一次页面访问。</p>
          </div>
          ${renderDiagram('schema')}
          ${renderDiagram('inherit')}
          ${renderDiagram('render')}
        </section>

        <section class="section">
          <div class="split reverse">
            <div class="split-media reveal">
              <div class="demo-box">
                <div class="term-bar">
                  <i></i><i></i><i></i><span>SSE Trace · project-assistant</span>
                  <button type="button" class="replay-btn" id="replay-trace">↻ 重新运行</button>
                </div>
                <div class="demo-body" id="agent-demo-body"></div>
              </div>
            </div>
            <div class="split-text reveal">
              <span class="eyebrow orange">AI NATIVE</span>
              <h2>Agent 就是一个配置文件</h2>
              <p>声明 prompt、可用的 Skill 和 Tool，框架负责调用模型、执行工具、回填结果、记录 Trace。MCP Server 启动即注册，invoke_agent 让多个 Agent 组队协作。</p>
              <ul class="check orange">
                <li>OpenAI 兼容模型一行配置，自定义 Provider 随意扩展</li>
                <li>同步与 SSE 流式接口，步骤实时推送</li>
                <li>Guardrail、线程记忆、Eval 回归一应俱全</li>
              </ul>
              <pre class="mini-code"><code class="hljs">${hl(agentSnippet, 'typescript')}</code></pre>
            </div>
          </div>
        </section>

        <section class="section section--tight">
          <div class="section-head reveal">
            <span class="eyebrow orange">AGENT LOOP</span>
            <h2>看得见的<em>Agent 运行循环</em></h2>
            <p>每一次 plan、工具调用、观察与委派都会成为一个 Step，写入 Trace 并通过 SSE 实时推送到前端。</p>
          </div>
          ${renderDiagram('loop')}
          ${renderDiagram('runtime')}
          <div class="diagram-grid">
            ${renderDiagram('tools')}
            ${renderDiagram('rag')}
            ${renderDiagram('multi')}
            ${renderDiagram('stream')}
          </div>
        </section>

        <section class="section">
          <div class="section-head reveal">
            <span class="eyebrow">GET STARTED</span>
            <h2>三步<em>跑起来</em></h2>
          </div>
          <div class="steps">
            <div class="spot-card step-card reveal">
              <span class="step-num">1</span>
              <h3>安装框架</h3>
              <p>以下命令安装 npm 稳定版。${window.ELPIS_PREVIEW && !legacyGuide ? '请按升级指南试装 3.0。' : ''}</p>
              <pre>${installCommand}<button class="copy-btn" type="button" data-copy="${installCommand}">复制</button></pre>
            </div>
            <div class="spot-card step-card reveal">
              <span class="step-num">2</span>
              <h3>写入口与模块</h3>
              <p>server.js 启动服务，app/modules 下写 Nest 模块。</p>
              <pre>const { serverStart } = require('@fsiaonma/elpis');
serverStart({
  name: 'MyApp',
  homePage: '/view/project-list',
});<button class="copy-btn" type="button" data-copy="const { serverStart } = require('@fsiaonma/elpis');&#10;serverStart({&#10;  name: 'MyApp',&#10;  homePage: '/view/project-list',&#10;});">复制</button></pre>
            </div>
            <div class="spot-card step-card reveal">
              <span class="step-num">3</span>
              <h3>启动开发</h3>
              <p>按快速开始配置脚本，在两个终端分别启动前端和服务端。</p>
              <pre>npm run build:dev
npm run dev<button class="copy-btn" type="button" data-copy="npm run build:dev&#10;npm run dev">复制</button></pre>
            </div>
          </div>
        </section>

        <section class="section" style="padding-top:8px">
          <div class="section-head reveal">
            <span class="eyebrow">TECH STACK</span>
            <h2>站在<em>成熟生态</em>之上</h2>
            <p>服务端、前端与 AI 均选用经过大规模验证的主流开源技术。</p>
          </div>
          <div class="stack-groups reveal">
            <div class="spot-card stack-group">
              <div class="stack-group-head"><i class="dot-sky"></i><strong>服务端与基础设施</strong><span>Server &amp; Runtime</span></div>
              <div class="stack-pills">
                <span><b>NestJS</b> 12</span><span><b>Express</b> 5</span>
                <span><b>TypeScript</b></span><span><b>class-validator</b></span>
                <span><b>Knex</b></span><span><b>log4js</b></span>
              </div>
            </div>
            <div class="spot-card stack-group">
              <div class="stack-group-head"><i class="dot-ind"></i><strong>前端与工程化</strong><span>Frontend &amp; Schema</span></div>
              <div class="stack-pills">
                <span><b>Vue</b> 3</span><span><b>Vite</b> 8</span>
                <span><b>Element Plus</b></span><span><b>Pinia</b></span>
                <span><b>Vue Router</b></span><span><b>Ajv</b></span>
              </div>
            </div>
            <div class="spot-card stack-group is-ai">
              <div class="stack-group-head"><i class="dot-ora"></i><strong>AI Agent 与向量</strong><span>AI &amp; Data</span></div>
              <div class="stack-pills">
                <span><b>LangGraph</b></span><span><b>LangChain</b></span>
                <span><b>OpenAI</b> API</span><span><b>MCP</b></span>
                <span><b>Qdrant</b></span><span><b>Zod</b></span>
              </div>
            </div>
          </div>
        </section>

        <section class="cta reveal">
          <h2>现在就开始构建你的应用</h2>
          <p>从一个接口、一个页面、一个 Agent 开始。</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#guide/quick-start.md">阅读快速开始 →</a>
            <a class="btn btn-ghost" href="#guide/structure.md">了解项目结构</a>
          </div>
        </section>
      </div>`;

    renderHeroTerm('boot');
    renderSchemaDemo();
    renderAgentDemo();
    initHeroCanvas(document.getElementById('hero-canvas'));

    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.08 });
    mainEl.querySelectorAll('.reveal').forEach((el, i) => {
      if (!el.classList.contains('in')) el.style.transitionDelay = `${(i % 4) * 55}ms`;
      io.observe(el);
    });
  }

  /* ---------- Spotlight hover ---------- */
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
    container.querySelectorAll('table').forEach((table) => {
      const wrap = document.createElement('div');
      wrap.className = 'table-wrap';
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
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
    }, { rootMargin: '0px 0px -70% 0px' });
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

  function loadDoc(path, anchor) {
    closeLightbox();
    closeSearch();
    document.querySelectorAll('.nav-link').forEach((l) => l.classList.toggle('active', l.dataset.path === path));

    if (path === HOME) {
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
    md.innerHTML = marked.parse(bundle[path]);
    enhanceMarkdown(md);
    renderToc(md, document.getElementById('toc'));
    document.title = `${meta?.label ?? path} · Elpis`;
    scrollToAnchor(anchor);
  }

  function handleRoute() {
    const raw = decodeURIComponent(location.hash.replace(/^#/, ''));
    const mdIdx = raw.indexOf('.md');
    if (!raw || mdIdx < 0) { loadDoc(HOME); return; }
    const path = raw.slice(0, mdIdx + 3);
    const rest = raw.slice(mdIdx + 3);
    loadDoc(path, rest.startsWith('#') ? rest.slice(1) : null);
  }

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
      <a class="search-item${i === 0 ? ' active' : ''}" href="#${it.path}">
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
  searchModal.addEventListener('click', (e) => {
    if (e.target === searchModal || e.target.closest('.search-item')) closeSearch();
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

    const htab = e.target.closest('[data-htab]');
    if (htab) {
      mainEl.querySelectorAll('[data-htab]').forEach((t) => t.classList.toggle('active', t === htab));
      return renderHeroTerm(htab.dataset.htab);
    }

    const st = e.target.closest('[data-schema-toggle]');
    if (st) {
      schemaState[st.dataset.schemaToggle] = !schemaState[st.dataset.schemaToggle];
      return renderSchemaDemo();
    }
    if (e.target.closest('#replay-trace')) return renderAgentDemo();

    const zoomBtn = e.target.closest('[data-zoom]');
    if (zoomBtn) return openLightbox(zoomBtn.dataset.zoom);

    const figLink = e.target.closest('[data-fig]');
    if (figLink) return document.getElementById(figLink.dataset.fig)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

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
    if (e.target.closest('#side-search-btn')) return openSearch();
    if (e.target.closest('#theme-btn')) {
      const cur = document.documentElement.getAttribute('data-theme');
      return applyTheme(cur === 'dark' ? 'light' : 'dark', true);
    }
    const link = e.target.closest('[data-path]');
    if (!link) return;
    e.preventDefault();
    location.hash = link.dataset.path;
    document.body.classList.remove('nav-open');
  });

  document.getElementById('menu-btn')?.addEventListener('click', () => document.body.classList.toggle('nav-open'));
  document.getElementById('mobile-search-btn')?.addEventListener('click', openSearch);
  document.getElementById('backdrop')?.addEventListener('click', () => document.body.classList.remove('nav-open'));
  window.addEventListener('hashchange', handleRoute);

  renderSidebar();
  handleRoute();
})();
