// Text is shared by the full-size and portrait compositions. 'parallel' never
// implies a call from one sibling to the next. Arrows describe actual order.
const node = (art, color, title, code, ...lines) => ({ art, color, title, code, lines });
const path = (...nodes) => ({ type: 'path', nodes });
const parallel = (...nodes) => ({ type: 'parallel', nodes });
const focus = (...fields) => parallel(node(...fields));
const join = { type: 'join' };
const fork = { type: 'fork' };
const section = (title) => ({ type: 'section', title });
const note = (...lines) => ({ type: 'note', lines });

export const figures = [
  {
    name: 'architecture',
    title: '编程助手与应用内 Agent',
    rows: [
      parallel(
        node(
          'console',
          0,
          '开发时 · 编程助手',
          'Context → RepoMap',
          '读取业务约定，重扫调用范围，运行回归测试。',
          '需要时用 Observe 和 Eval 核对运行结果。',
        ),
        node(
          'agent',
          2,
          '运行时 · 应用内 Agent',
          'ai.access → LangGraph',
          '内置 HTTP 先授权，模型再选择动作。',
          'Skill 或 Tool 在许可范围内执行业务。',
        ),
      ),
      join,
      focus(
        'compute',
        1,
        '业务能力与访问规则',
        'Capability  /  Core',
        'Capability 记录规则与代码位置。',
        '服务和 Skill 共用 Core 绑定的处理函数。',
      ),
      note(
        'aiRuntime: false 关闭内置运行时，编程助手仍可查规则和运行测试。',
        '全栈应用使用 Vite、Vue、NestJS 和 TypeScript。',
        'Sandbox 仅在显式调用时隔离已登记的任务。',
      ),
    ],
  },
  {
    name: 'maintenance',
    title: '修改库存字段，如何验证影响？',
    rows: [
      path(
        node('files', 0, '查业务约定', 'Context', '从 stock.read 找到规则。', '成本字段必须留在服务端。'),
        node(
          'branch',
          1,
          '核对调用范围',
          'RepoMap',
          'impact stock.read --strict',
          '重扫 src，核对 stock.skill.js。',
        ),
        node(
          'console',
          2,
          '修改并回归',
          'node check.js',
          '先写字段范围测试，再改实现。',
          '运行检查，验证服务返回值。',
        ),
      ),
      section('涉及 Agent 时，再核对实际执行与回答'),
      parallel(
        node(
          'signal',
          0,
          '还原实际执行',
          'Observe  /  runId',
          '按 runId 查授权范围内的 Trace。',
          '核对版本、执行步骤与实际取数记录。',
        ),
        node(
          'shield',
          2,
          '对照独立预期',
          'Eval  /  A1',
          '工具读到 7，回答却只说“已完成”。',
          '回答不合格，应说明 A1 库存为 7。',
        ),
      ),
    ],
  },
  {
    name: 'core',
    title: '两个入口，共用一次库存查询绑定',
    rows: [
      parallel(
        node('server', 0, '普通服务', 'StockService', '通过库存服务查询 A1。'),
        node('agent', 2, '应用内 Agent', 'read-stock Skill', '通过 Skill 查询同一商品。'),
      ),
      join,
      focus(
        'shield',
        1,
        '服务端提供可信调用者',
        'stock.invoke(input, caller)',
        'parse → authorize → execute → present',
        '解析商品号，核对仓库和读取权限，再取数并筛选字段。',
      ),
      fork,
      parallel(
        node('lock', 3, '拒绝访问', 'authorize', '停止处理，业务数据读取 0 次。'),
        node('files', 2, '授权通过', 'present', '只返回 A1 和数量 7，隐藏成本。'),
      ),
    ],
  },
  {
    name: 'agent-loop',
    title: 'Agent 如何决定下一步',
    rows: [
      focus('entry', 0, '输入检查与上下文', 'Guardrail', '命中输入规则时停止。通过后组合提示词、历史和本次输入。'),
      {
        type: 'loop',
        nodes: [
          node('compute', 1, '模型决策', 'plan', '选择工具或直接回答。', '有工具调用时进入执行。'),
          node('tools', 2, '并行执行', 'execute', '校验参数和权限，执行工具。', '拒绝或失败也要返回结果。'),
          node('signal', 0, '回填结果', 'observe', '追加 tool 消息。', '将更新后的上下文交回模型。'),
        ],
      },
      focus(
        'chat',
        3,
        '结束本轮',
        'final  /  maxIterations',
        '无工具调用或达到轮次上限时结束。',
        '内置 HTTP 只返回获准的回答与步骤摘要。',
      ),
      note('Memory 按作用域和 Agent 隔离。Trace 保存状态需按 runId 单独核对。'),
    ],
  },
  {
    name: 'ai-runtime',
    title: 'Agent 请求的执行路径',
    type: 'stack',
    layers: [
      node(
        'entry',
        0,
        '请求接入',
        'HTTP / SSE  →  ai.access  →  Agent',
        '应用为 HTTP 请求授权，Nest 服务可在进程内直接调用。',
      ),
      node(
        'compute',
        1,
        '运行编排',
        'plan  →  execute  →  observe',
        'LangGraph 回填结果，直至模型作答或达到轮次上限。',
      ),
      node(
        'tools',
        2,
        '能力调用',
        'LLM / Skill / Tool / MCP / Agent',
        '模型选择动作，运行时按权限调用工具或委派子任务。',
      ),
      node(
        'store',
        3,
        '存储与外部服务',
        'Memory  /  Trace  /  Vector Store',
        '按线程读取历史，用 runId 追踪执行，按需检索知识库。',
      ),
    ],
    tags: ['ACCESS', 'ORCHESTRATION', 'CAPABILITIES', 'INFRASTRUCTURE'],
  },
  {
    name: 'tool-registry',
    title: '工具如何注册并参与决策',
    rows: [
      parallel(
        node('files', 0, '业务 Skill', 'SkillScanner', '扫描 dist/skills。', '加载编译后的技能声明。'),
        node(
          'tools',
          2,
          '内置与自定义工具',
          'register()',
          '内置 retrieve、invoke_agent。',
          '服务也可注册业务工具。',
        ),
        node('server', 3, '外部 MCP 服务', 'stdio  /  HTTP', '启动时获取工具列表。'),
      ),
      join,
      focus('compute', 1, '按名称注册', 'ToolRegistry', '同名工具以后注册的为准。', 'GET /api/ai/tool/list'),
      section('运行时按声明与调用者权限筛选'),
      path(
        node('shield', 0, '授权筛选', 'skills  /  tools', '核对 Agent 的声明与许可。'),
        node('branch', 1, '模型选择', 'plan', '只向模型提供获准的工具。'),
        node('signal', 2, '执行并回填', 'execute', '并行调用，成功和失败均回填。'),
      ),
    ],
  },
  {
    name: 'rag-flow',
    title: '从原始文档到带引用的回答',
    rows: [
      section('建立索引'),
      path(
        node('files', 0, '读取文档', 'ingestFromDirectory()', '支持 .md 和 .txt。'),
        node('slices', 1, '切分片段', 'Chunker', '滑动窗口 800，重叠 100。'),
        node('vectors', 2, '编码向量', 'Embedding', '按配置选择模型提供方。'),
      ),
      focus(
        'store',
        3,
        '向量存储',
        'Vector Store  /  file · Qdrant',
        '保存向量、文档标识和片段原文。默认使用文件存储。',
      ),
      section('Agent 调用 retrieve'),
      path(
        node('search', 0, '检索问题', 'retrieve(query)', '编码问题，按向量相似度检索。'),
        node('files', 1, '返回 topK 片段', 'docId · text · score', '保留来源和相似度。'),
        node('chat', 2, '生成回答', 'LLM', '根据片段作答并标注来源。'),
      ),
    ],
  },
  {
    name: 'multi-agent',
    title: '父 Agent 如何委派并汇总任务',
    rows: [
      focus(
        'agent',
        0,
        '接收任务',
        'task-supervisor  /  invoke_agent',
        '检查工具许可、委派范围、深度与环路。每次委派都要通过 Guardrail。',
      ),
      fork,
      parallel(
        node(
          'search',
          1,
          '读取授权记录',
          'record-reader',
          '使用 read-record 或 retrieve。',
          '子 Agent 独立核准动作。',
        ),
        node(
          'files',
          2,
          '整理报告',
          'report-writer',
          '用自己的 Skill 和 Tool 汇总允许公开的字段。',
          '子 Agent 使用独立提示词。',
        ),
      ),
      join,
      focus(
        'branch',
        3,
        '父 Agent 汇总输出',
        'delegation  /  parentRunId',
        '子记录带有 Agent 和 parentRunId。',
        'HTTP 不展开子树，子记录需单独授权。',
      ),
    ],
  },
  {
    name: 'stream-sequence',
    title: 'SSE 流式响应的成功路径',
    type: 'sequence',
    actors: [
      ['前端', 'web'],
      ['AiController', 'entry'],
      ['编排器', 'compute'],
      ['模型与工具', 'tools'],
    ],
    messages: [
      [0, 1, 'POST · 请求'],
      [1, 2, 'streamRun()'],
      [2, 3, 'plan · 模型决策'],
      [2, 0, 'step · plan'],
      [2, 3, 'execute · 并行执行'],
      [2, 0, 'step · skill / tool'],
      [2, 0, 'step · observe'],
      [2, 3, 'plan · 不再调用工具'],
      [2, 0, 'delta · 获准的回答'],
      [2, 0, 'step · final'],
      [2, 0, 'done · 成功摘要'],
    ],
  },
  {
    name: 'boot-flow',
    title: '启动服务与构建前端',
    rows: [
      parallel(
        node(
          'server',
          0,
          '服务端启动',
          'serverStart()',
          '合并框架、业务与环境配置。',
          '扫描 dist/modules 下的 *.module.js。',
          '按配置初始化 AI，注册全局处理器。',
          '服务监听 PORT，默认 8080。',
        ),
        node(
          'web',
          2,
          '前端构建',
          'frontendBuild()',
          '扫描 pages/**/entry.*.js，同名业务优先。',
          'Vite 为每个入口生成 entry.<page>.tpl。',
          '开发时由 127.0.0.1:9002 提供热更新。',
          '生产资源写入 app/public/dist/prod。',
        ),
      ),
      join,
      focus(
        'console',
        1,
        '访问页面',
        'GET /view/<page>',
        'ViewController 调用 Nunjucks 渲染模板。',
        '将 projKey 和 options 注入页面。',
      ),
      note(
        '传统应用可设置 aiRuntime: false，跳过内置 AI 初始化。',
        '开发用 npm run build:dev 和 npm run dev。',
        '生产构建用 npm run build:prod。',
      ),
    ],
  },
  {
    name: 'request-pipeline',
    title: 'HTTP 请求的校验与执行',
    type: 'stack',
    tags: ['GUARDS', 'INTERCEPTOR', 'VALIDATION', 'RESPONSE'],
    layers: [
      node(
        'shield',
        0,
        '签名与身份',
        'ApiSignGuard  →  业务 Guard',
        '校验 s_t 和 s_sign，签名失败返回 445。应用核实身份。',
      ),
      node('branch', 1, '注入项目标识', 'ProjKeyInterceptor', '写入 req.projKey，缺少 proj_key 时返回 446。'),
      node(
        'files',
        2,
        '参数与业务校验',
        'ValidationPipe  →  Controller  →  Service',
        'DTO 校验失败返回 442。核对对象权限后才能取数。',
      ),
      node(
        'signal',
        3,
        '统一响应',
        '$curl  /  success · data · metadata',
        '失败返回 message 和 code，未捕获异常码为 50000。',
      ),
    ],
  },
  {
    name: 'schema-flow',
    title: '一个字段如何生成页面控件',
    type: 'mapping',
    mappings: [
      ['searchOption', '搜索栏', 'GET {api}/list', 'searchConfig'],
      ['tableOption', '表格', 'headerButtons · rowButtons', 'tableConfig'],
      ['createFormOption', '新增表单', 'POST {api}', 'componentConfig'],
      ['editFormOption', '编辑与删除', 'PUT {api} · DELETE {api}', 'componentConfig'],
      ['detailPanelOption', '详情面板', 'GET {api}?id=', 'record_name'],
    ],
  },
  {
    name: 'model-inherit',
    title: '一份管理模板如何派生多个项目',
    rows: [
      focus(
        'files',
        0,
        '共享页面与菜单',
        'model/business/model.js',
        'model 定义基础配置。各 project 按需覆盖或追加。',
      ),
      fork,
      parallel(
        node('web', 1, '主项目', 'project/main.js', '修改名称，追加店铺设置。'),
        node('slices', 2, '分支项目', 'project/branch.js', '覆盖订单菜单，改用 iframe。'),
        node('branch', 3, '测试项目', 'project/test.js', '追加分析页面，采用侧栏导航。'),
      ),
      section('mergeWith 按 key 合并所选项目的配置'),
      parallel(
        node('files', 0, '覆盖', 'model + project', '同一 key 的对象字段深度合并。'),
        node('tools', 1, '新增', 'project only', '项目独有项追加到数组末尾。'),
        node('lock', 2, '保留', 'model only', '保留模板独有项。'),
      ),
      note('GET /api/project?proj_key=main'),
    ],
  },
  {
    name: 'page-render',
    title: '从页面地址到可操作的视图',
    rows: [
      path(
        node(
          'server',
          0,
          '请求模板',
          '/view/dashboard',
          'ViewController 渲染模板。',
          '项目参数为 proj_key=main。',
        ),
        node('compute', 1, '挂载应用', 'boot()', 'Vue 3 · Element Plus', 'Pinia · Router'),
        node('files', 2, '读取配置', 'GET /api/project', '合并 model 和 project。', '更新菜单和项目状态。'),
      ),
      section('根据 menu[].moduleType 选择视图'),
      parallel(
        node('web', 0, '配置页面', 'schema', 'schemaConfig', '生成表格与表单。'),
        node('slices', 1, '内嵌页面', 'iframe', 'iframeConfig.path', '指向外部页面。'),
        node('console', 2, '业务组件', 'custom', 'router.js', '注册业务 Vue 页面。'),
        node('branch', 3, '二级菜单', 'sider', 'siderConfig.menu', '支持嵌套菜单。'),
      ),
      note('业务请求由 $curl 附带 s_t、s_sign 和 proj_key，服务端验证后调用业务 Controller。'),
    ],
  },
];
