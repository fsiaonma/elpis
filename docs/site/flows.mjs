// A row describes parallel branches. A path describes ordered steps.
// Reflow the same labels vertically on phones without scaling desktop text down.
export const flows = {
  'agent-loop': {
    title: 'Agent 运行循环 · LangGraph',
    draw({heading, path, loop, row, note}) {
      heading('branch', '一次请求如何得到回答');
      path([
        ['用户输入', 'agent · input · threadId'],
        ['Guardrail', '关键词或正则命中时停止'],
        ['plan · 模型决策', '根据上下文选择工具或回答'],
      ]);
      loop();
      row([
        ['green', '工具调用', '并行执行 tool_calls', 'Skill · Tool · MCP', 'retrieve 检索或 invoke_agent 委派'],
        ['violet', 'final · 返回结果或错误', '无工具调用或达到 maxIterations', 'Memory 按范围与 Agent 隔离', '按 runId 另查 Trace 保存状态'],
      ]);
      note('lock', 'HTTP 只公开获准的回答与步骤摘要');
    },
  },
  'ai-runtime': {
    title: 'AI 运行时分层',
    draw({layers}) {
      layers([
        ['terminal', '接入层', 'blue', [
          ['HTTP · SSE', 'POST /api/ai/agent/run', '流式入口追加 /stream'],
          ['Nest 服务', 'orchestrator.run()', '进程内直接调用'],
          ['授权查询', 'GET /api/ai/agent/list', 'GET /api/ai/trace/:runId'],
        ]],
        ['branch', '编排层', 'violet', [
          ['Guardrail', '检查输入，构建上下文', 'prompt · 历史 · 输入'],
          ['LangGraphOrchestrator', 'plan → execute → observe', '最多执行 maxIterations 轮'],
          ['final', '提交会话，返回获准回答', '单独核对 Trace 写入'],
        ]],
        ['layers', '能力层', 'green', [
          ['Planner · LLM', 'OpenAI 兼容接口', '可替换 LlmProvider'],
          ['Executor · 工具执行', 'Skill · ToolRegistry · MCP', '并行调用，失败也回填'],
          ['Delegation · 委派', 'invoke_agent', '检查深度、环路与权限'],
        ]],
        ['database', '存储与外部服务', 'blue', [
          ['Memory · Trace', '.elpis/memory', '按 runId 查询记录'],
          ['向量检索', 'Chunker · Embedding', 'file 或 Qdrant'],
          ['外部接口', 'LLM · Embedding API', 'MCP 通过 stdio 或 HTTP'],
        ]],
      ]);
    },
  },
  'tool-registry': {
    title: '工具注册与调用',
    draw({heading, row, converge, bar, path}) {
      heading('layers', '工具从哪里来');
      row([
        ['blue', 'SkillScanner', 'app/skills/*.skill.ts', '扫描 dist/skills'],
        ['blue', '内置和业务 Tool', 'retrieve · invoke_agent', '服务中调用 register()'],
        ['blue', 'MCP Server', 'stdio 或 HTTP 接入', '启动时拉取工具列表'],
      ]);
      converge(3);
      bar('violet', 'ToolRegistry · 按名称注册', '同名时后注册覆盖', '工具清单  GET /api/ai/tool/list');
      heading('lock', '按声明与授权筛选动作', 'green');
      path([
        ['assistant.agent.ts', "skills: ['weather']", "tools: ['retrieve', 'greet']"],
        ['plan · LLM', '只向模型提供获准的工具', '模型返回 tool_calls'],
        ['execute', '并行执行并回填结果', '失败也交给模型继续判断'],
      ], 'green');
    },
  },
  'rag-flow': {
    title: 'RAG · 从文档到带引用的回答',
    draw({heading, path, down, bar}) {
      heading('database', '导入文档并建立索引');
      path([
        ['读取文件', 'ingestFromDirectory()', '支持 .md 和 .txt'],
        ['Chunker · 切分', '按滑动窗口切分片段', '窗口 800，重叠 100'],
        ['Embedding · 向量化', '将片段编码为向量', '可替换模型提供方'],
      ]);
      down();
      bar('violet', 'Vector Store · 向量存储', '默认使用文件存储，可接入 Qdrant', '保留文档标识与片段原文');
      heading('chat', 'Agent 调用 retrieve 检索', 'green');
      path([
        ['retrieve(query)', '用 Embedding 编码问题', '按向量相似度检索'],
        ['返回 topK 片段', 'docId · text · score', '保留来源与相似度'],
        ['LLM 回答', '根据命中片段组织回答', '引用 docId 与原文'],
      ], 'green');
    },
  },
  'multi-agent': {
    title: '多 Agent 协作与委派',
    draw({bar, split, row, converge, note}) {
      bar('blue', 'task-supervisor · 接收用户任务', "tools: ['invoke_agent']", '检查工具许可、委派范围、深度与环路');
      split();
      row([
        ['violet', 'record-reader', '读取已授权记录', 'read-record · retrieve', '独立 prompt，重新核准动作'],
        ['violet', 'report-writer', '汇总允许公开的字段', '使用自己的 Skill 和 Tool', '独立 prompt，重新核准动作'],
      ]);
      converge(2);
      bar('green', '父 Agent 汇总输出', '服务端记录 delegation 步骤', '子记录带 agent 和 parentRunId');
      note('lock', '每次委派都要通过 Guardrail');
      note('check', 'HTTP 不展开子树，子记录单独授权');
    },
  },
  'stream-sequence': {
    title: 'SSE 流式响应 · 成功路径',
    draw({sequence}) {
      sequence();
    },
  },
  'boot-flow': {
    title: '服务端启动与前端构建',
    draw({lanes, converge, bar}) {
      lanes([
        ['blue', 'terminal', '服务端 · serverStart()', [
          ['合并配置', '框架默认值 → 业务默认值 → 环境配置'],
          ['装配 Nest 模块', '扫描 dist/modules 下的 *.module.js'],
          ['按需初始化 AI', 'Agent · Skill · MCP · 业务工具', 'aiRuntime: false 跳过初始化'],
          ['注册全局处理器', 'ValidationPipe · AllExceptionsFilter', 'ApiSignGuard · ProjKeyInterceptor'],
          ['node server.js', '监听 PORT，默认 8080'],
        ]],
        ['green', 'layers', '前端 · frontendBuild()', [
          ['扫描页面入口', 'pages/**/entry.*.js，同名业务优先'],
          ['Vite 构建', '一个入口对应一个页面'],
          ['生成 entry.<page>.tpl', '开发环境指向 dev server', '生产环境指向 /dist/prod/'],
          ['开发 · npm run build:dev', '配合 npm run dev 启动服务', '127.0.0.1:9002 提供热更新'],
          ['生产 · npm run build:prod', '输出 app/public/dist/prod'],
        ]],
      ]);
      converge(2);
      bar('violet', 'GET /view/<page> · 访问页面', 'ViewController 用 nunjucks 渲染模板', '注入 projKey 和 options');
    },
  },
  'request-pipeline': {
    title: '一次 HTTP 请求的处理流程',
    draw({heading, path, bar, down}) {
      heading('lock', '请求进入服务端');
      path([
        ['ApiSignGuard', '校验 s_t 和 s_sign', '445 · 签名失败'],
        ['业务 Guard', '应用核实调用者身份', '失败时返回业务错误'],
        ['ProjKeyInterceptor', '注入 req.projKey', '446 · 缺少 proj_key'],
      ]);
      heading('branch', '校验参数并执行业务', 'green');
      path([
        ['ValidationPipe', 'DTO 校验与类型转换', '442 · 参数校验失败'],
        ['Controller', '调用对应业务服务', '按约定组织返回结果'],
        ['Service', '对象授权通过后取数', '50000 · 未捕获异常'],
      ], 'green');
      down();
      bar('violet', '统一响应 · 前端 $curl 按 code 处理', '成功  { success: true, data, metadata }', '失败  { success: false, message, code }');
    },
  },
  'schema-flow': {
    title: 'schemaConfig 到页面',
    draw({lanes, bar, converge}) {
      lanes([
        ['blue', 'terminal', '字段配置 · record_name', [
          ['searchOption', '生成搜索栏，按记录名筛选'],
          ['tableOption', '配置列表列名和显示方式'],
          ['createFormOption', '配置新增记录表单'],
          ['editFormOption', '配置修改记录表单'],
          ['detailPanelOption', '配置记录详情面板'],
        ]],
        ['green', 'layers', 'schema-view · 记录管理', [
          ['搜索栏 · searchConfig', 'GET {api}/list'],
          ['表格 · tableConfig', 'headerButtons 和 rowButtons'],
          ['新增 · componentConfig', 'POST {api}'],
          ['修改与删除', 'PUT {api}  ·  DELETE {api}'],
          ['查看详情', 'GET {api}?id='],
        ]],
      ]);
      converge(2);
      bar('violet', '应用提供业务接口', 'model/business/model.js 定义配置', 'api 指向 /api/proj/record');
    },
  },
  'model-inherit': {
    title: 'model 与 project 的继承',
    draw({bar, split, row, heading, note}) {
      bar('blue', 'model.js · 共用管理模板', 'model/business/model.js', '定义基础页面和菜单');
      split(3);
      row([
        ['green', 'project/main.js', '修改名称', '追加店铺设置菜单'],
        ['green', 'project/branch.js', '覆盖订单菜单', '改用 iframe 展示'],
        ['green', 'project/test.js', '追加数据分析页面', '采用侧边栏导航'],
      ]);
      heading('layers', 'mergeWith 按 key 合并配置', 'violet');
      row([
        ['violet', '覆盖', '两侧都有同一 key', '深度合并对象字段'],
        ['violet', '新增', '仅 project 定义', '追加到数组末尾'],
        ['violet', '保留', '仅 model 定义', '保留原有配置'],
      ]);
      note('check', 'GET /api/project?proj_key=main');
    },
  },
  'page-render': {
    title: '从 URL 到可操作的页面',
    draw({heading, path, row, down, bar}) {
      heading('terminal', '打开页面并载入项目配置');
      path([
        ['浏览器请求', '/view/dashboard?proj_key=main', 'ViewController 渲染模板'],
        ['boot() · 挂载应用', 'Vue 3 · Element Plus', 'Pinia · Router'],
        ['GET /api/project', '合并 model 和 project', '写入菜单和项目状态'],
      ]);
      heading('layers', '按 menu[].moduleType 选择视图', 'green');
      row([
        ['green', 'schema · 配置生成', 'schemaConfig 生成列表和表单', '/view/dashboard/schema'],
        ['green', 'iframe · 内嵌页面', 'iframeConfig.path 指向外部页面', '/view/dashboard/iframe'],
      ]);
      row([
        ['green', 'custom · 业务组件', 'router.js 注册业务 Vue 页面', '/view/dashboard{path}'],
        ['green', 'sider · 二级菜单', 'siderConfig.menu 支持嵌套', '/view/dashboard/sider'],
      ]);
      down();
      bar('violet', '业务请求 · $curl', '附带 s_t、s_sign 和 proj_key', '服务端验证后调用业务 Controller');
    },
  },
};
