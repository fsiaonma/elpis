/*
 * Elpis Harness 五项目联动 · 静态交互 Demo（纯函数部分）。
 * 不访问 DOM、网络或存储；唯一数据来源是同目录的 public.json。
 * 浏览器里挂到全局 HarnessDemo，测试里用 vm 直接加载。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.HarnessDemo = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const LANGS = ['zh', 'en'];
  const VERSIONS = ['before', 'after', 'unknown', 'missing', 'changed'];
  const RUN_VERSIONS = ['before', 'after'];
  const STEPS = ['conclusion', 'code', 'rule', 'run', 'observe', 'review', 'compare'];
  const PRODUCT = { code: 'RepoMap', rule: 'Context', run: 'Sandbox', observe: 'Observe', compare: 'Eval' };
  const UPSTREAM = { conclusion: [], code: [], rule: [], run: ['code', 'rule'], observe: ['run'], review: ['observe'], compare: ['review'] };
  const DEFAULT_ROUTE = { version: 'after', step: 'conclusion' };
  const REVIEW_STATES = ['approved', 'pending', 'rejected'];
  const SITE_HOME = '../index.html#index.md';
  // 指南随文档发布后把 published 改为 true；测试会核对它与 docs/guide 下的文件是否一致。
  const GUIDE = { route: 'guide/harness-integration.md', published: true };
  // 与官网首页「Elpis Harness 工程体系」里已有的入口保持一致，不新增未上线的地址。
  const PRODUCT_LINKS = [
    ['Elpis RepoMap', 'https://fsiaonma.github.io/elpis-repomap/'],
    ['Elpis Context', 'https://fsiaonma.github.io/elpis-context/'],
    ['Elpis Sandbox', 'https://fsiaonma.github.io/elpis-sandbox/'],
    ['Elpis Observe', 'https://fsiaonma.github.io/elpis-observe/'],
    ['Elpis Eval', 'https://fsiaonma.github.io/elpis-eval/'],
  ];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const code = (s) => `<code>${esc(s)}</code>`;

  /* ---------- 文案 ---------- */
  const T = {
    zh: {
      htmlLang: 'zh-CN',
      docTitle: '五项目联动 · Elpis Harness',
      brandBack: '返回 Elpis 官网',
      demoName: '五项目联动',
      badge: '合成演示 · 不是本机运行',
      caveatsLabel: '三点说明',
      caveats: [
        ['合成演示，不是本机运行。', '数据是一份冻结的公开样例，页面不读取你的环境，也不连接任何服务。'],
        ['受控执行不代表实机验证。', '样例里的执行走的是验收与教学用的受控替代层。'],
        ['修好检查程序，不等于性能改善。', '检查能算出结果之后，超标的那一次仍然超标。'],
      ],
      skip: '跳到内容',
      langNav: '语言',
      h1: '上次检查失败，是服务慢，还是检查程序坏了？',
      lead: '用一份固定的演示数据，走一遍五个工具各自查到了什么，最后回答上面这个问题。',
      storyLabel: '先了解背景',
      story: (n, th, out) => [
        ['背景', `一个小服务有一项“延迟检查”：量 ${n} 次响应时间，超过 ${th} ms 才算超标。`],
        ['出事了', `上次检查没有给出结果，只回了一句“${out}”。`],
        ['这一页怎么看', '先看结论，再按 7 个步骤看五个工具各自给出的证据。随时可以切换“修复前 / 修复后”对照。'],
      ],
      glossTitle: '这一页里的几个词',
      gloss: [
        ['合成演示', '数据是专门为演示准备的一份固定样例，页面不会在你的机器上运行任何东西。'],
        ['Skill', 'Agent 可以调用的一个能力函数。这里指“检查延迟”这个动作。'],
        ['快照', '某一时刻代码内容的指纹。两次结果对应同一个快照，才能放在一起比较。'],
        ['批次', 'Observe 整理好、准备交给 Eval 评分的一组运行记录。'],
        ['受控执行', '用教学与验收专用的替代层来执行，不是真实容器，所以不能当作隔离能力的验证。'],
      ],
      versionNav: '切换版本',
      groupMain: '主线：同一次检查，修复前后对照',
      groupCounter: '进阶：三种不能算“通过”的情况（可以先跳过）',
      version: {
        before: ['修复前', '检查程序失败'],
        after: ['修复后', '算出结果，仍有超标'],
        unknown: ['未知', '回收与摘要未知'],
        missing: ['缺证据', '没有调用证据'],
        changed: ['不可比', '快照不同'],
      },
      stepNav: '步骤',
      step: { conclusion: '结论', code: '代码依据', rule: '工程约定', run: '执行', observe: '运行记录', review: '人工审核', compare: '版本对比' },
      stepQ: {
        conclusion: '到底是哪里出了问题？',
        code: '检查用到了哪段代码？',
        rule: '团队怎样定义“超标”？',
        run: '真的跑一遍，结果如何？',
        observe: '这次运行留下了什么记录？',
        review: '这些记录能交给评测吗？',
        compare: '修复前后差在哪里？',
      },
      role: {
        conclusion: '把后面六步的证据汇总成一句话。',
        code: 'RepoMap 读代码仓库，找出文件之间谁依赖谁。',
        rule: 'Context 读仓库里的文档，找出团队写下的约定。',
        run: 'Sandbox 在隔离环境里真正执行一次任务，并交回一张回执。',
        observe: 'Observe 把每次运行的过程记下来，事后可以一步步回看。',
        review: '交给评测之前，由人看一眼要交的内容，确认了才算数。',
        compare: 'Eval 用同一个标准给两次运行打分，再比较差异。',
      },
      productOf: { conclusion: '应用', review: '人' },
      tone: { ok: '有证据', bad: '失败', unk: '未知', off: '未提供', pending: '待审核', rejected: '已否决', locked: '未评分', cmp: '不可比', lack: '缺证据' },
      tri: { yes: '是', no: '否', unknown: '未知', none: '未提供', missing: '缺证据' },
      loading: '正在读取合成样例…',
      errTitle: '没能读到演示数据',
      errBody: {
        load: '同目录的 <code>public.json</code> 没有读取成功。页面不会改用别的数据，也不会去探测本机服务。',
        schema: '<code>public.json</code> 不是本页支持的合成样例（需要 <code>schemaVersion: 1</code>、<code>mode: synthetic-demo</code>）。',
      },
      errFile: '如果是直接双击打开的本地文件，浏览器会拦截读取；请通过任意静态服务访问本目录。',
      retry: '重新读取',
      nfTitle: '没有这个视图',
      nfBody: '链接里的语言、版本或步骤不在本演示范围内。',
      nfLink: '回到修复后的结论',
      backToConclusion: '返回结论',
      prev: '上一步',
      next: '下一步',
      upstream: '这一步依据的上游',
      sourceEnd: '这里是源头证据，可以直接对照源行。',
      seeEvidence: '查看依据',
      line: (n) => `第 ${n} 行`,
      copy: '复制',
      copied: '已复制',
      syntheticId: '合成占位 ID',
      // 结论
      cEyebrow: '结论',
      hBefore: (c) => `检查程序失败（${c}），没有算出是否超标。`,
      sBefore: '失败的是检查程序，不是“服务变慢”的证据。',
      hAfter: (n, x, th) => `检查程序已修复并算出结果：${n} 次测量中仍有 ${x} 次超过 ${th} ms。`,
      sAfter: '修好了检查程序，不代表服务性能变好。',
      hUnknown: '回执没有说明资源是否回收，也没有结果摘要，只能标为未知。',
      sUnknown: '未知不是成功，也不是失败。',
      hMissing: (v) => `没有观察到调用证据：不能算通过，有效样本为 ${v}。`,
      sMissing: '缺证据不等于没问题，也不会被补成“已调用”。',
      hChanged: (r) => `两次结果绑定的快照不同（${r}），不可比较。`,
      sChanged: '换题目或换数据得到的“提升”不算修复。',
      pairTitle: '同一次检查，修复前后的回答',
      pairNow: '当前查看',
      answerLabel: '回答开头的问题',
      answer: {
        before: '这次失败只说明检查程序没跑通，还看不出服务是快是慢。切到“修复后”，看修好之后的结果。',
        after: (x) => `上次失败是检查程序坏了，不是服务变慢。修好之后才看清：服务确实有 ${x} 次超标，这是另一件要处理的事。`,
      },
      counterIntro: {
        unknown: '这是一个反例：假设 Sandbox 交回的回执缺了两项关键信息。',
        missing: '这是一个反例：假设根本没有观察到这次调用。',
        changed: '这是一个反例：假设修复前后检查的不是同一份代码。',
      },
      claimsTitle: '结论背后的证据，一步一句',
      clCode: (f, to, l) => `检查入口 ${code(f)} 用到了 ${code(to)}，引用在第 ${l} 行。`,
      clRule: (doc, th) => `${code(doc)} 约定：严格大于 ${th} ms 才算超标，恰好 ${th} ms 不算。`,
      clRunBefore: (s, o, c) => `Skill ${code(s)} 实际执行 ${code(o)}，被判为非法序列（${code(c)}）。`,
      clRunAfter: (s, o, x, n) => `Skill ${code(s)} 实际执行 ${code(o)} 成功：${n} 次里有 ${x} 次超标。`,
      clObserve: (a, b, c) => `Observe 读回这次运行：已调用 ${a}、成功 ${b}、与预期相符 ${c}。`,
      clReview: { approved: '两个批次的预览都已由人审核通过（合成记录）。', pending: '有批次停在待审核，还没有交给 Eval。', rejected: '有批次被否决，不会交给 Eval。' },
      clCompare: (v, f, r, i) => `同一预期下“之前失败、修复后通过”：可比 ${v} · 修复 ${f} · 回退 ${r} · 不可比 ${i}。`,
      clCompareLocked: '审核没有全部通过，这一次不评分。',
      clUnknown: '回执里的回收状态和结果摘要都是未知，页面不会把它猜成“已回收”或“未超标”。',
      clMissing: (v) => `是否调用、是否成功、是否相符都没有证据；有效样本 ${v}，不计为成功。`,
      clChanged: (r) => `对比两侧的快照不一致（${code(r)}），Eval 标为不可比较。`,
      clSame: '代码依据和工程约定与主场景相同，仍可对照源行。',
      reviewChanged: '你在“人工审核”里改动了演示状态，版本对比随之变化。',
      // 代码 / 约定
      codeLead: '在这个演示项目里，RepoMap 找到一条依赖关系：检查入口引用了延迟数据的定义。下面是它指出的那一行代码。',
      edge: '依赖边',
      edgeFrom: '引用方',
      edgeTo: '被依赖',
      ruleLead: 'Context 在同一份代码里找到团队写下的约定，并指出它在哪一行。应用先确认约定和检查任务用的是同一个标准，才允许往下执行。',
      ruleCheck: '语义核对',
      ruleCheckRows: (th) => [
        ['约定原文', `严格大于 ${th} ms 才算超标`],
        ['固定任务的阈值', `${th} ms（来自修复后回执的摘要）`],
        ['恰好等于阈值', '不算超标'],
      ],
      ruleAgree: '两者一致，允许进入执行。',
      ruleNote: '文件只提供证据，不授予权限：它不能改变阈值，也不能改变执行入口。',
      snapshotNote: '本反例假设对比两侧绑定的快照不同。下面展示的是主场景快照的证据，仅供对照。',
      // 执行
      runLead: { before: '旧版序列化器在数字之间误插了空行，任务把输入判为非法序列。', after: '修复版只改了序列化逻辑，测量值、阈值和任务入口都没有变。' },
      controlled: '受控执行（验收与教学路径的替代层），不代表实机验证。',
      skill: 'Skill',
      operation: '实际执行的任务',
      alias: '运行别名',
      status: '状态',
      statusWord: { failed: '失败', succeeded: '成功' },
      serviceCode: '服务错误码',
      cleaned: '资源已回收',
      output: '应用回答',
      summary: '结果摘要',
      sCount: '测量次数',
      sThreshold: '阈值',
      sExceeded: '超标次数',
      sWithin: '全部在预算内',
      noCode: '无',
      valuesTitle: '同一份已授权测量值（ms）',
      valuesNote: { before: '修复前没有算出结果，所以不标注哪一次超标。', after: (x) => `严格大于阈值的有 ${x} 次，已标出。` },
      thresholdLine: (th) => `阈值 ${th} ms`,
      over: '超标',
      notComputed: '未计算',
      runUnknownLead: '本反例只给出回执里的两个字段，而且都是未知。',
      runUnknownNote: '没有回收证明就不说“已回收”，没有摘要就不说“未超标”。其余字段本反例没有提供。',
      emptyTitle: '这一步没有数据',
      emptyBody: { unknown: '“未知”反例只描述执行回执，这一环节没有提供数据。', missing: '“缺证据”反例里没有执行回执，也就没有可展示的内容。', changed: '“不可比”反例只描述版本对比，这一环节没有提供数据。' },
      emptyLink: '去看这个反例发生的步骤',
      // 运行记录
      observeLead: 'Observe 收到这次调用的记录，敏感内容已经去掉。逐条展开，可以看清每一条属于哪一类，不用凭名称猜。',
      recKind: { exec: '观察到的执行', cleanup: '资源回收', answer: '回答', evidence: '证据来源' },
      recApp: (s) => `应用调用 Skill ${code(s)}`,
      recOp: (o) => `任务 ${code(o)} 执行`,
      recCleanup: '执行结束后的资源回收',
      recAnswer: '应用给出的回答',
      recEvidence: '本次运行引用的证据',
      called: '已调用',
      succeeded: '执行成功',
      matched: '与预期相符',
      readback: '读回的判定字段',
      idsTitle: 'ID 对照（排障用）',
      idsNote: '以下是由公开别名派生的合成占位 ID，只用来演示长 ID 的核对方式，不对应任何真实运行。',
      idLabel: { snapshot: '快照', repomap: 'RepoMap 报告', context: 'Context 报告', run: '应用运行', execution: '执行', observe: 'Observe 来源', report: 'Eval 报告' },
      observeMissingLead: '“缺证据”反例：Observe 里读不到这次调用的判定字段。',
      observeMissingNote: '没有实际调用，就不生成“已调用”的样本。',
      // 审核
      reviewLead: 'Observe 先生成一份预览。人看过要交接的内容、来源和警告并确认之后，Eval 才会评分。可以否决，也可以重新打开。下面的按钮可以点，试试否决后会怎样。',
      reviewMemory: '这里的操作只保存在当前页面的内存里，刷新即恢复，不会写入任何地方。',
      batch: (a) => `批次 ${a}`,
      handover: '将要交接的内容',
      sourceRun: '来源',
      warning: '警告',
      warnBefore: '这个批次记录的是一次失败的调用，交接后应被判为未通过。',
      warnAfter: '检查成功但业务仍然超标。Eval 不评判业务是否达标。',
      excluded: '不进入 Eval 的内容',
      excludedList: '原始响应、输入引用、密钥、用户路径、Sandbox 字段',
      reviewState: { approved: '已通过', pending: '待审核', rejected: '已否决' },
      act: { approved: '通过', pending: '重开待审', rejected: '否决', reset: '重置' },
      resetAll: '全部重置为合成记录',
      gateTitle: '交接结果',
      gate: {
        approved: '两个批次都已通过：Eval 收到 2 个批次，可以评分。',
        pending: '有批次停在待审核：Eval 收到 0 个批次，尚未评分。',
        rejected: '有批次被否决：不交接，Eval 收到 0 个批次。重置后可以重来。',
      },
      gateLink: '查看版本对比',
      reviewNone: '没有实际调用，就没有可以预览和交接的批次。',
      // 对比
      compareLead: 'Eval 对同一预期判定两个经审核的批次。它只回答“是否与预期相符”，不评判容器隔离或业务是否达标。',
      verdict: '之前失败，修复后通过',
      counters: { valid: '可比', fixed: '修复', regression: '回退', incomparable: '不可比' },
      field: '判定字段',
      lockedTitle: { pending: '尚未评分：停在待审核', rejected: '没有评分：批次被否决' },
      lockedBody: '对比只使用人审核通过的批次。当前没有结果可以展示，也不会用旧结果代替。',
      lockedLink: '回到人工审核',
      counterTitle: '三种不能算“通过”的情况',
      counterCards: {
        unknown: '回收与摘要未知：不猜测。',
        missing: (v) => `没有调用证据：有效样本 ${v}。`,
        changed: (r) => `快照不同（${r}）：不可比较。`,
      },
      cmpUnknown: '结果摘要是未知，无法判定是否与预期相符，因此不产生对比结论。',
      cmpMissing: '三个判定字段都没有证据，有效样本为 0。证据不足不是成功。',
      valid: '有效样本',
      cmpChanged: '对比两侧必须绑定同一快照。快照不同，只能标为不可比较，不能算修复或回退。',
      comparable: '可以比较',
      reason: '原因',
      // 页脚
      journeys: '看完之后',
      j1: ['只想看懂', '看这一页就够了：不用安装，也不需要密钥、模型或容器。'],
      j2: ['想在本机跑一遍', '按说明准备五个仓库，四条命令走完整条链路，中途会停下来等你审核。缺服务时不会自动切换到演示。'],
      j3: ['想排查问题', '每一环都有自己的 ID，可以顺着 ID 逐环核对。在“运行记录”里可以看到长 ID 的对照方式。'],
      guide: '图文说明与本地运行',
      guidePending: '图文说明 · 随文档发布',
      products: '五个产品都可以单独使用',
      footNote: '本页是 Elpis 官网的一部分，只加载同目录的静态文件。',
    },
    en: {
      htmlLang: 'en',
      docTitle: 'Harness Integration · Elpis',
      brandBack: 'Back to Elpis',
      demoName: 'Harness Integration',
      badge: 'Synthetic demo · not run on this machine',
      caveatsLabel: 'Three notes',
      caveats: [
        ['Synthetic demo, not run on this machine.', 'The data is one frozen public sample. This page does not read your environment or contact any service.'],
        ['A controlled run is not a real-machine verification.', 'The sample runs went through the controlled substitute layer used for acceptance and teaching.'],
        ['Fixing the checker is not a performance improvement.', 'Once the check can compute a result, the measurement that was over budget is still over budget.'],
      ],
      skip: 'Skip to content',
      langNav: 'Language',
      h1: 'Did the last check fail because the service is slow, or because the checker is broken?',
      lead: 'One fixed demo data set, followed through five tools to see what each of them found, and to answer the question above.',
      storyLabel: 'Background first',
      story: (n, th, out) => [
        ['Background', `A small service has a "latency check": it takes ${n} response-time measurements, and anything above ${th} ms is over budget.`],
        ['What went wrong', `The last check produced no result. It only answered "${out}".`],
        ['How to read this page', 'Read the conclusion first, then follow the 7 steps to see the evidence each of the five tools provides. You can switch between "Before fix" and "After fix" at any time.'],
      ],
      glossTitle: 'A few words used on this page',
      gloss: [
        ['Synthetic demo', 'The data is one fixed sample prepared for this demo. The page runs nothing on your machine.'],
        ['Skill', 'A capability function an agent can call. Here it is the "check latency" action.'],
        ['Snapshot', 'A fingerprint of the code at one moment. Two results can only be compared when they belong to the same snapshot.'],
        ['Batch', 'A set of run records that Observe has prepared for Eval to score.'],
        ['Controlled run', 'Executed through a substitute layer meant for teaching and acceptance, not a real container, so it proves nothing about isolation.'],
      ],
      versionNav: 'Switch version',
      groupMain: 'Main line: the same check, before and after the fix',
      groupCounter: 'Advanced: three cases that do not count as "passed" (skip at first)',
      version: {
        before: ['Before fix', 'Checker failed'],
        after: ['After fix', 'Computed, still over budget'],
        unknown: ['Unknown', 'Cleanup and summary unknown'],
        missing: ['Missing', 'No evidence of a call'],
        changed: ['Incomparable', 'Different snapshot'],
      },
      stepNav: 'Steps',
      step: { conclusion: 'Conclusion', code: 'Code evidence', rule: 'Convention', run: 'Execution', observe: 'Run record', review: 'Human review', compare: 'Comparison' },
      stepQ: {
        conclusion: 'What actually went wrong?',
        code: 'Which code does the check use?',
        rule: 'How does the team define "over budget"?',
        run: 'Run it for real: what happens?',
        observe: 'What record did this run leave?',
        review: 'Can these records go to evaluation?',
        compare: 'What changed between before and after?',
      },
      role: {
        conclusion: 'Sums up the evidence of the six steps below in one sentence.',
        code: 'RepoMap reads the repository and finds which file depends on which.',
        rule: 'Context reads the written material in the repository and finds the conventions the team wrote down.',
        run: 'Sandbox really executes one task in an isolated environment and hands back a receipt.',
        observe: 'Observe records how each run went, so it can be replayed step by step later.',
        review: 'Before anything goes to evaluation, a person looks at what will be handed over and confirms it.',
        compare: 'Eval scores both runs against the same standard and compares them.',
      },
      productOf: { conclusion: 'App', review: 'Human' },
      tone: { ok: 'Evidence', bad: 'Failed', unk: 'Unknown', off: 'Not provided', pending: 'Pending', rejected: 'Rejected', locked: 'Not scored', cmp: 'Incomparable', lack: 'Missing' },
      tri: { yes: 'yes', no: 'no', unknown: 'unknown', none: 'not provided', missing: 'no evidence' },
      loading: 'Reading the synthetic sample…',
      errTitle: 'The demo data could not be read',
      errBody: {
        load: '<code>public.json</code> next to this page could not be read. The page will not fall back to other data and will not probe local services.',
        schema: '<code>public.json</code> is not a sample this page supports (it needs <code>schemaVersion: 1</code> and <code>mode: synthetic-demo</code>).',
      },
      errFile: 'If you opened the file directly from disk, the browser blocks the read. Serve this folder with any static server instead.',
      retry: 'Read again',
      nfTitle: 'No such view',
      nfBody: 'The language, version or step in this link is outside this demo.',
      nfLink: 'Go to the after-fix conclusion',
      backToConclusion: 'Back to conclusion',
      prev: 'Previous',
      next: 'Next',
      upstream: 'Upstream evidence for this step',
      sourceEnd: 'This is source evidence. You can check it against the source line.',
      seeEvidence: 'See evidence',
      line: (n) => `line ${n}`,
      copy: 'Copy',
      copied: 'Copied',
      syntheticId: 'Synthetic placeholder ID',
      cEyebrow: 'Conclusion',
      hBefore: (c) => `The checker failed (${c}) and never computed whether the budget was exceeded.`,
      sBefore: 'The checker failed. That is not evidence that the service got slower.',
      hAfter: (n, x, th) => `The checker is fixed and computed a result: ${x} of ${n} measurements is still over ${th} ms.`,
      sAfter: 'Fixing the checker does not mean the service got faster.',
      hUnknown: 'The receipt does not say whether resources were cleaned up and has no result summary, so both stay unknown.',
      sUnknown: 'Unknown is neither success nor failure.',
      hMissing: (v) => `No evidence of a call was observed: it cannot count as passed, and valid samples are ${v}.`,
      sMissing: 'Missing evidence is not a clean result, and it is never filled in as "called".',
      hChanged: (r) => `The two results are bound to different snapshots (${r}), so they cannot be compared.`,
      sChanged: 'An "improvement" obtained by changing the question or the data is not a fix.',
      pairTitle: 'The same check, answered before and after the fix',
      pairNow: 'viewing',
      answerLabel: 'Answer to the opening question',
      answer: {
        before: 'This failure only shows that the checker did not get through. It says nothing yet about how fast the service is. Switch to "After fix" to see the result once it is repaired.',
        after: (x) => `The last failure was a broken checker, not a slower service. Only after the fix does it become visible that the service really has ${x} measurement over budget, which is a separate thing to deal with.`,
      },
      counterIntro: {
        unknown: 'This is a counterexample: suppose the receipt handed back by Sandbox lacks two key pieces of information.',
        missing: 'This is a counterexample: suppose the call was never observed at all.',
        changed: 'This is a counterexample: suppose the two checks did not look at the same code.',
      },
      claimsTitle: 'The evidence behind the conclusion, one line per step',
      clCode: (f, to, l) => `The check entry ${code(f)} uses ${code(to)}; the reference is on line ${l}.`,
      clRule: (doc, th) => `${code(doc)} says: over budget means strictly greater than ${th} ms; exactly ${th} ms is within budget.`,
      clRunBefore: (s, o, c) => `Skill ${code(s)} actually ran ${code(o)}, which rejected the input as an invalid series (${code(c)}).`,
      clRunAfter: (s, o, x, n) => `Skill ${code(s)} actually ran ${code(o)} successfully: ${x} of ${n} is over budget.`,
      clObserve: (a, b, c) => `Observe read this run back: called ${a}, succeeded ${b}, matched expectation ${c}.`,
      clReview: { approved: 'Both batch previews were approved by a person (synthetic record).', pending: 'A batch is waiting for review and has not been handed to Eval.', rejected: 'A batch was rejected and will not be handed to Eval.' },
      clCompare: (v, f, r, i) => `Against the same expectation, "failed before, passes after": comparable ${v} · fixed ${f} · regression ${r} · incomparable ${i}.`,
      clCompareLocked: 'Not every batch is approved, so nothing is scored this time.',
      clUnknown: 'Cleanup status and result summary are both unknown in the receipt. The page does not guess "cleaned" or "within budget".',
      clMissing: (v) => `There is no evidence for called, succeeded or matched; valid samples ${v}, not counted as success.`,
      clChanged: (r) => `The two sides are bound to different snapshots (${code(r)}); Eval marks them incomparable.`,
      clSame: 'Code evidence and the convention are the same as in the main scenario and can still be checked against the source.',
      reviewChanged: 'You changed the demo state in "Human review"; the comparison follows it.',
      codeLead: 'In this demo project RepoMap finds one dependency: the check entry refers to the definition of the latency data. Below is the line of code it points to.',
      edge: 'Dependency edge',
      edgeFrom: 'Importer',
      edgeTo: 'Dependency',
      ruleLead: 'Context finds the convention the team wrote down in the same code, and says which line it is on. The app first confirms that the convention and the check task use the same standard, and only then goes on to execute.',
      ruleCheck: 'Semantic check',
      ruleCheckRows: (th) => [
        ['Convention text', `over budget means strictly greater than ${th} ms`],
        ['Threshold of the fixed task', `${th} ms (from the after-fix receipt summary)`],
        ['Exactly at the threshold', 'within budget'],
      ],
      ruleAgree: 'They agree, so execution is allowed.',
      ruleNote: 'A file only provides evidence. It grants no permission: it cannot change the threshold or the entry point.',
      snapshotNote: 'This counterexample assumes the two sides are bound to different snapshots. The evidence below is from the main scenario snapshot, for reference only.',
      runLead: { before: 'The old serializer inserted blank lines between the numbers, so the task rejected the input as an invalid series.', after: 'The fix only changed the serializer. Measurements, threshold and task entry point are unchanged.' },
      controlled: 'Controlled run (the substitute layer for acceptance and teaching), not a real-machine verification.',
      skill: 'Skill',
      operation: 'Task actually run',
      alias: 'Run alias',
      status: 'Status',
      statusWord: { failed: 'failed', succeeded: 'succeeded' },
      serviceCode: 'Service error code',
      cleaned: 'Resources cleaned up',
      output: 'App answer',
      summary: 'Result summary',
      sCount: 'Measurements',
      sThreshold: 'Threshold',
      sExceeded: 'Over budget',
      sWithin: 'All within budget',
      noCode: 'none',
      valuesTitle: 'The same authorised measurements (ms)',
      valuesNote: { before: 'Nothing was computed before the fix, so no measurement is marked as over budget.', after: (x) => `${x} measurement is strictly above the threshold and is marked.` },
      thresholdLine: (th) => `Threshold ${th} ms`,
      over: 'over budget',
      notComputed: 'Not computed',
      runUnknownLead: 'This counterexample gives only two receipt fields, and both are unknown.',
      runUnknownNote: 'Without proof of cleanup the page does not say "cleaned"; without a summary it does not say "within budget". The other fields are not provided here.',
      emptyTitle: 'No data for this step',
      emptyBody: { unknown: 'The "unknown" counterexample only describes the execution receipt. This step has no data.', missing: 'The "missing" counterexample has no execution receipt, so there is nothing to show.', changed: 'The "incomparable" counterexample only describes the comparison. This step has no data.' },
      emptyLink: 'Go to the step where this counterexample happens',
      observeLead: 'Observe receives the record of this call with sensitive content already removed. Open each entry to see which kind it is, instead of guessing from names.',
      recKind: { exec: 'Observed execution', cleanup: 'Resource cleanup', answer: 'Answer', evidence: 'Evidence source' },
      recApp: (s) => `App calls Skill ${code(s)}`,
      recOp: (o) => `Task ${code(o)} runs`,
      recCleanup: 'Resource cleanup after the run',
      recAnswer: 'Answer given by the app',
      recEvidence: 'Evidence referenced by this run',
      called: 'Called',
      succeeded: 'Succeeded',
      matched: 'Matched expectation',
      readback: 'Verdict fields read back',
      idsTitle: 'ID cross-check (for troubleshooting)',
      idsNote: 'These are synthetic placeholder IDs derived from the public aliases. They only show how long IDs are cross-checked and do not correspond to any real run.',
      idLabel: { snapshot: 'Snapshot', repomap: 'RepoMap report', context: 'Context report', run: 'App run', execution: 'Execution', observe: 'Observe source', report: 'Eval report' },
      observeMissingLead: '"Missing" counterexample: the verdict fields of this call cannot be read from Observe.',
      observeMissingNote: 'Without an actual call, no "called" sample is generated.',
      reviewLead: 'Observe first produces a preview. Eval scores only after a person has read what will be handed over, its source and its warnings, and confirmed. You can reject or reopen. The buttons below work: try rejecting to see what happens.',
      reviewMemory: 'What you do here lives only in this page\'s memory. A refresh restores it; nothing is written anywhere.',
      batch: (a) => `Batch ${a}`,
      handover: 'What will be handed over',
      sourceRun: 'Source',
      warning: 'Warning',
      warnBefore: 'This batch records a failed call. After handover it should be judged as not passed.',
      warnAfter: 'The check succeeded but the business result is still over budget. Eval does not judge whether the business target is met.',
      excluded: 'Never sent to Eval',
      excludedList: 'raw responses, input references, secrets, user paths, Sandbox fields',
      reviewState: { approved: 'Approved', pending: 'Pending', rejected: 'Rejected' },
      act: { approved: 'Approve', pending: 'Reopen', rejected: 'Reject', reset: 'Reset' },
      resetAll: 'Reset all to the synthetic record',
      gateTitle: 'Handover result',
      gate: {
        approved: 'Both batches are approved: Eval receives 2 batches and can score.',
        pending: 'A batch is waiting for review: Eval receives 0 batches and nothing is scored yet.',
        rejected: 'A batch was rejected: nothing is handed over and Eval receives 0 batches. Reset to start again.',
      },
      gateLink: 'See the comparison',
      reviewNone: 'Without an actual call there is no batch to preview or hand over.',
      compareLead: 'Eval judges two reviewed batches against the same expectation. It only answers "does it match the expectation"; it does not judge container isolation or whether the business target is met.',
      verdict: 'Failed before, passes after the fix',
      counters: { valid: 'Comparable', fixed: 'Fixed', regression: 'Regression', incomparable: 'Incomparable' },
      field: 'Verdict field',
      lockedTitle: { pending: 'Not scored yet: waiting for review', rejected: 'Not scored: a batch was rejected' },
      lockedBody: 'The comparison only uses batches approved by a person. There is no result to show, and an older result is not used in its place.',
      lockedLink: 'Back to human review',
      counterTitle: 'Three cases that do not count as "passed"',
      counterCards: {
        unknown: 'Cleanup and summary unknown: no guessing.',
        missing: (v) => `No evidence of a call: valid samples ${v}.`,
        changed: (r) => `Different snapshot (${r}): incomparable.`,
      },
      cmpUnknown: 'The result summary is unknown, so it is impossible to tell whether it matches the expectation. No comparison verdict is produced.',
      cmpMissing: 'None of the three verdict fields has evidence, so valid samples are 0. Insufficient evidence is not success.',
      valid: 'Valid samples',
      cmpChanged: 'Both sides must be bound to the same snapshot. With different snapshots the result can only be marked incomparable, never fixed or regressed.',
      comparable: 'Comparable',
      reason: 'Reason',
      journeys: 'After this page',
      j1: ['Just want to understand it', 'This page is enough: no install, key, model or container needed.'],
      j2: ['Want to run it locally', 'Prepare the five repositories as described and go through the whole chain in four commands; it stops halfway and waits for your review. A missing service never falls back to this demo.'],
      j3: ['Want to troubleshoot', 'Every link has its own ID, so you can check them one by one. "Run record" shows how long IDs are cross-checked.'],
      guide: 'Walkthrough and local run',
      guidePending: 'Walkthrough · ships with the docs',
      products: 'Each of the five products can be used on its own',
      footNote: 'This page is part of the Elpis site and only loads static files from its own folder.',
    },
  };

  /* ---------- 路由 ---------- */
  const formatRoute = (r) => `#/${r.lang}/${r.version}/${r.step}`;

  function parseRoute(hash, fallbackLang) {
    const fallback = LANGS.includes(fallbackLang) ? fallbackLang : 'zh';
    const parts = String(hash || '').replace(/^#/, '').split('/').filter(Boolean);
    const [lang, version, step, ...rest] = parts;
    const route = {
      lang: LANGS.includes(lang) ? lang : fallback,
      version: VERSIONS.includes(version) ? version : DEFAULT_ROUTE.version,
      step: STEPS.includes(step) ? step : DEFAULT_ROUTE.step,
    };
    // 语言、版本、步骤可以从右往左省略；写了但不认识的片段按“没有这个视图”处理。
    route.notFound = (lang !== undefined && !LANGS.includes(lang))
      || (version !== undefined && !VERSIONS.includes(version))
      || (step !== undefined && !STEPS.includes(step))
      || rest.length > 0;
    route.canonical = formatRoute(route);
    route.redirect = !route.notFound && route.canonical !== `#${String(hash || '').replace(/^#/, '')}`;
    return route;
  }

  /* ---------- 数据 ---------- */
  function validate(dto) {
    const ok = dto && dto.schemaVersion === 1 && dto.mode === 'synthetic-demo'
      && dto.source && Array.isArray(dto.values) && dto.before && dto.after && dto.after.summary
      && dto.comparison && dto.counterexamples;
    if (!ok) { const e = new Error('unsupported public.json'); e.code = 'schema'; throw e; }
    return dto;
  }

  // 合成占位 ID：仅由公开字段确定性派生，用于演示长 ID 的展示与核对。
  function syntheticId(dto, kind, alias) {
    let hex = '';
    for (let round = 0; round < 4; round++) {
      let h = 0x811c9dc5;
      for (const ch of `${dto.schemaVersion}|${dto.mode}|${kind}|${alias}|${round}`) {
        h ^= ch.charCodeAt(0);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      hex += h.toString(16).padStart(8, '0');
    }
    return `synthetic-${kind}-${alias}-${hex}`;
  }

  /* ---------- 审核状态（仅内存） ---------- */
  const defaultReview = () => ({ before: 'approved', after: 'approved' });

  function applyReview(review, action) {
    const [target, op] = String(action || '').split(':');
    if (target === 'all' && op === 'reset') return defaultReview();
    if (!RUN_VERSIONS.includes(target)) return review;
    if (op === 'reset') return { ...review, [target]: 'approved' };
    if (!REVIEW_STATES.includes(op)) return review;
    return { ...review, [target]: op };
  }

  function reviewGate(review) {
    const states = RUN_VERSIONS.map((v) => review[v]);
    if (states.includes('rejected')) return 'rejected';
    if (states.includes('pending')) return 'pending';
    return 'approved';
  }

  const isDefaultReview = (review) => RUN_VERSIONS.every((v) => review[v] === 'approved');

  /* ---------- 步骤状态 ---------- */
  const COUNTER_FOCUS = { unknown: 'run', missing: 'observe', changed: 'compare' };

  function stepTone(version, step, review) {
    const gate = reviewGate(review);
    if (step === 'code' || step === 'rule') return 'ok';
    if (RUN_VERSIONS.includes(version)) {
      if (step === 'conclusion' || step === 'run') return version === 'before' ? 'bad' : 'ok';
      if (step === 'observe') return 'ok';
      if (step === 'review') return gate === 'approved' ? 'ok' : gate;
      return gate === 'approved' ? 'ok' : 'locked';
    }
    const table = {
      unknown: { conclusion: 'unk', run: 'unk' },
      missing: { conclusion: 'lack', observe: 'lack', compare: 'lack' },
      changed: { conclusion: 'cmp', compare: 'cmp' },
    };
    return table[version][step] || 'off';
  }

  /* ---------- 小部件 ---------- */
  function tri(t, value, nullWord) {
    if (value === true) return `<span class="hx-chip is-ok">${t.tri.yes}</span>`;
    if (value === false) return `<span class="hx-chip is-bad">${t.tri.no}</span>`;
    if (value === null) return `<span class="hx-chip is-unk">${t.tri[nullWord || 'unknown']}</span>`;
    return `<span class="hx-chip is-off">${t.tri.none}</span>`;
  }
  const triWord = (t, value) => (value === true ? t.tri.yes : value === false ? t.tri.no : value === null ? t.tri.unknown : t.tri.none);
  const kv = (label, value) => `<div class="hx-kv"><dt>${label}</dt><dd>${value}</dd></div>`;
  const note = (tone, html) => `<p class="hx-note is-${tone}">${html}</p>`;

  function sourceBlock(t, file, line, text) {
    return `<figure class="hx-src">
      <figcaption>${code(file)}<span>${esc(t.line(line))}</span></figcaption>
      <pre><span class="hx-ln" aria-hidden="true">${esc(line)}</span><code>${esc(text)}</code></pre>
    </figure>`;
  }

  function idRow(t, label, id) {
    return `<div class="hx-id"><span class="hx-id-label">${esc(label)}</span><code class="hx-id-value">${esc(id)}</code><button type="button" class="hx-btn is-small" data-copy="${esc(id)}" data-copied="${esc(t.copied)}" aria-label="${esc(`${t.copy} · ${label}`)}">${esc(t.copy)}</button></div>`;
  }

  function idTable(c, aliases) {
    const { t, dto } = c;
    const rows = [
      idRow(t, t.idLabel.snapshot, syntheticId(dto, 'snapshot', 'target')),
      idRow(t, t.idLabel.repomap, syntheticId(dto, 'repomap-report', 'target')),
      idRow(t, t.idLabel.context, syntheticId(dto, 'context-report', 'target')),
    ];
    for (const alias of aliases) {
      for (const kind of ['run', 'execution', 'observe', 'report']) {
        rows.push(idRow(t, `${t.idLabel[kind]} · ${alias}`, syntheticId(dto, kind, alias)));
      }
    }
    return `<details class="hx-details hx-ids">
      <summary>${t.idsTitle}<span class="hx-chip is-off">${t.syntheticId}</span></summary>
      <div class="hx-details-body">${note('info', t.idsNote)}${rows.join('')}</div>
    </details>`;
  }

  function emptyState(c) {
    const { t, version } = c;
    return `<div class="hx-state is-empty" data-state="empty">
      <h3>${t.emptyTitle}</h3>
      <p>${t.emptyBody[version]}</p>
      <a class="hx-btn" href="${c.link(COUNTER_FOCUS[version])}">${t.emptyLink}：${t.step[COUNTER_FOCUS[version]]} →</a>
    </div>`;
  }

  /* ---------- 各步骤 ---------- */
  function headline(c) {
    const { t, dto, version } = c;
    const s = dto.after.summary;
    if (version === 'before') return [t.hBefore(esc(dto.before.serviceCode)), t.sBefore];
    if (version === 'after') return [t.hAfter(esc(s.count), esc(s.exceededCount), esc(s.thresholdMs)), t.sAfter];
    if (version === 'unknown') return [t.hUnknown, t.sUnknown];
    if (version === 'missing') return [t.hMissing(esc(dto.counterexamples.missing.valid)), t.sMissing];
    return [t.hChanged(esc(dto.counterexamples.changedRule.reason)), t.sChanged];
  }

  function claims(c) {
    const { t, dto, version, review } = c;
    const src = dto.source;
    const th = dto.after.summary.thresholdMs;
    const list = [];
    if (version === 'unknown') list.push(['run', t.clUnknown]);
    if (version === 'missing') list.push(['observe', t.clMissing(esc(dto.counterexamples.missing.valid))]);
    if (version === 'changed') list.push(['compare', t.clChanged(dto.counterexamples.changedRule.reason)]);
    list.push(['code', t.clCode(src.from, src.to, esc(src.line))]);
    list.push(['rule', t.clRule(src.document, esc(th))]);
    if (RUN_VERSIONS.includes(version)) {
      const run = dto[version];
      const s = dto.after.summary;
      list.push(['run', version === 'before'
        ? t.clRunBefore(dto.skill, dto.operation, run.serviceCode)
        : t.clRunAfter(dto.skill, dto.operation, esc(s.exceededCount), esc(s.count))]);
      list.push(['observe', t.clObserve(triWord(t, run.called), triWord(t, run.succeeded), triWord(t, run.matched))]);
      const gate = reviewGate(review);
      const cmp = dto.comparison;
      list.push(['review', t.clReview[gate]]);
      list.push(['compare', gate === 'approved'
        ? t.clCompare(esc(cmp.valid), esc(cmp.fixed), esc(cmp.regression), esc(cmp.incomparable))
        : t.clCompareLocked]);
    }
    return list;
  }

  // 修复前后两张小卡：同一次检查两版各回答了什么，点一下切换版本。
  function pair(c) {
    const { t, dto, version } = c;
    const card = (v) => `<a class="hx-pair-card is-${v}${v === version ? ' is-current' : ''}" href="${c.link('conclusion', v)}">
        <small>${t.version[v][0]}${v === version ? ` · ${t.pairNow}` : ''}</small>
        <strong lang="zh-CN">“${esc(dto[v].output)}”</strong>
        <span>${t.version[v][1]}</span>
      </a>`;
    return `<div class="hx-pair" role="group" aria-label="${t.pairTitle}" data-pair>
        ${card('before')}<span class="hx-pair-arrow" aria-hidden="true">→</span>${card('after')}
      </div>`;
  }

  function panelConclusion(c) {
    const { t, dto, version, review } = c;
    const [h, s] = headline(c);
    const tone = stepTone(version, 'conclusion', review);
    const main = RUN_VERSIONS.includes(version);
    const intro = main ? pair(c) : note('info', t.counterIntro[version]);
    const answer = main
      ? `<p class="hx-answer" data-answer><b>${t.answerLabel}</b><span>${version === 'after' ? t.answer.after(esc(dto.after.summary.exceededCount)) : t.answer.before}</span></p>`
      : '';
    const items = claims(c).map(([step, html]) => `<li class="hx-claim" data-claim="${step}">
        <span class="hx-claim-tag">${PRODUCT[step] || t.productOf[step]}</span>
        <p>${html}</p>
        <a class="hx-claim-link" href="${c.link(step)}">${t.seeEvidence}：${t.step[step]}<span aria-hidden="true"> →</span></a>
      </li>`).join('');
    const changed = RUN_VERSIONS.includes(version) && !isDefaultReview(review)
      ? note('warn', `${t.reviewChanged} <a href="${c.link('review')}">${t.step.review} →</a>`) : '';
    return `${intro}
      <div class="hx-verdict is-${tone}" data-verdict="${version}">
        <span class="hx-chip is-${tone}">${t.tone[tone]}</span>
        <p class="hx-verdict-main">${h}</p>
        <p class="hx-verdict-sub">${s}</p>
      </div>
      ${answer}
      ${changed}
      <h3>${t.claimsTitle}</h3>
      <ol class="hx-claims">${items}</ol>`;
  }

  function panelCode(c) {
    const { t, dto, version } = c;
    const s = dto.source;
    return `<p class="hx-lead">${t.codeLead}</p>
      ${version === 'changed' ? note('warn', t.snapshotNote) : ''}
      <div class="hx-edge" role="group" aria-label="${t.edge}">
        <div><small>${t.edgeFrom}</small>${code(s.from)}</div>
        <span class="hx-edge-arrow" aria-hidden="true">→</span>
        <div><small>${t.edgeTo}</small>${code(s.to)}</div>
      </div>
      ${sourceBlock(t, s.from, s.line, s.import)}`;
  }

  function panelRule(c) {
    const { t, dto, version } = c;
    const s = dto.source;
    const th = esc(dto.after.summary.thresholdMs);
    return `<p class="hx-lead">${t.ruleLead}</p>
      ${version === 'changed' ? note('warn', t.snapshotNote) : ''}
      ${sourceBlock(t, s.document, s.ruleLine, s.rule)}
      <h3>${t.ruleCheck}</h3>
      <dl class="hx-kvs">${t.ruleCheckRows(th).map(([k, v]) => kv(k, v)).join('')}</dl>
      ${note('ok', t.ruleAgree)}
      ${note('info', t.ruleNote)}`;
  }

  function valuesChart(c) {
    const { t, dto, version } = c;
    const th = dto.after.summary.thresholdMs;
    const scale = Math.max(...dto.values, th) * 1.15;
    const computed = version === 'after';
    const bars = dto.values.map((v, i) => {
      const over = computed && v > th;
      return `<li class="${over ? 'is-over' : ''}" style="--h:${((v / scale) * 100).toFixed(1)}%" aria-label="#${i + 1}: ${esc(v)} ms${over ? ` (${t.over})` : ''}">
        <b>${esc(v)}</b><i></i><small>#${i + 1}</small></li>`;
    }).join('');
    return `<div class="hx-chart">
      <h3>${t.valuesTitle}</h3>
      <div class="hx-bars-wrap" style="--th:${(th / scale).toFixed(3)}">
        <ol class="hx-bars">${bars}</ol>
        <span class="hx-threshold">${esc(t.thresholdLine(th))}</span>
      </div>
      <p class="hx-chart-note">${computed ? esc(t.valuesNote.after(dto.after.summary.exceededCount)) : t.valuesNote.before}</p>
    </div>`;
  }

  function summaryRows(t, s) {
    return `<dl class="hx-kvs is-grid">
      ${kv(t.sCount, esc(s.count))}
      ${kv(t.sThreshold, `${esc(s.thresholdMs)} ms`)}
      ${kv(t.sExceeded, esc(s.exceededCount))}
      ${kv(t.sWithin, tri(t, s.withinBudget))}
    </dl>`;
  }

  function panelRun(c) {
    const { t, dto, version } = c;
    if (version === 'unknown') {
      const u = dto.counterexamples.unknown;
      return `<p class="hx-lead">${t.runUnknownLead}</p>
        <dl class="hx-kvs" data-state="unknown">
          ${kv(t.cleaned, tri(t, u.cleaned))}
          ${kv(t.summary, tri(t, u.summary))}
          ${kv(t.status, tri(t, undefined))}
          ${kv(t.output, tri(t, undefined))}
        </dl>
        ${note('unk', t.runUnknownNote)}`;
    }
    if (!RUN_VERSIONS.includes(version)) return emptyState(c);
    const run = dto[version];
    const failed = run.status !== 'succeeded';
    return `<p class="hx-lead">${t.runLead[version]}</p>
      ${note('info', t.controlled)}
      <dl class="hx-kvs">
        ${kv(t.skill, code(dto.skill))}
        ${kv(t.operation, code(dto.operation))}
        ${kv(t.alias, code(run.alias))}
        ${kv(t.status, `<span class="hx-chip is-${failed ? 'bad' : 'ok'}">${esc(t.statusWord[run.status] || run.status)}</span>`)}
        ${kv(t.serviceCode, run.serviceCode ? `<code class="hx-long">${esc(run.serviceCode)}</code>` : `<span class="hx-muted">${t.noCode}</span>`)}
        ${kv(t.cleaned, tri(t, run.cleaned))}
        ${kv(t.output, `<span lang="zh-CN">${esc(run.output)}</span>`)}
      </dl>
      ${valuesChart(c)}
      <h3>${t.summary}</h3>
      ${run.summary ? summaryRows(t, run.summary) : `<p class="hx-muted" data-state="not-computed">${t.notComputed}</p>`}
      ${version === 'after' ? note('warn', t.sAfter) : note('warn', t.sBefore)}`;
  }

  function record(t, kind, titleHtml, bodyHtml, tone, open) {
    return `<li><details class="hx-details hx-record"${open ? ' open' : ''}>
      <summary><span class="hx-dot is-${tone}" aria-hidden="true"></span><span class="hx-record-title">${titleHtml}</span><span class="hx-record-kind">${t.recKind[kind]}</span></summary>
      <div class="hx-details-body">${bodyHtml}</div>
    </details></li>`;
  }

  function panelObserve(c) {
    const { t, dto, version } = c;
    if (version === 'missing') {
      const m = dto.counterexamples.missing;
      return `<p class="hx-lead">${t.observeMissingLead}</p>
        <dl class="hx-kvs" data-state="missing">
          ${kv(t.called, tri(t, m.called, 'missing'))}
          ${kv(t.succeeded, tri(t, m.succeeded, 'missing'))}
          ${kv(t.matched, tri(t, m.matched, 'missing'))}
        </dl>
        ${note('unk', t.observeMissingNote)}`;
    }
    if (!RUN_VERSIONS.includes(version)) return emptyState(c);
    const run = dto[version];
    const s = dto.source;
    const failed = run.status !== 'succeeded';
    const records = [
      record(t, 'exec', t.recApp(dto.skill), `<dl class="hx-kvs">${kv(t.skill, code(dto.skill))}${kv(t.called, tri(t, run.called))}${kv(t.alias, code(run.alias))}</dl>`, 'ok', true),
      record(t, 'exec', t.recOp(dto.operation), `<dl class="hx-kvs">${kv(t.status, `<span class="hx-chip is-${failed ? 'bad' : 'ok'}">${esc(t.statusWord[run.status] || run.status)}</span>`)}${kv(t.serviceCode, run.serviceCode ? `<code class="hx-long">${esc(run.serviceCode)}</code>` : `<span class="hx-muted">${t.noCode}</span>`)}${kv(t.succeeded, tri(t, run.succeeded))}</dl>`, failed ? 'bad' : 'ok', true),
      record(t, 'cleanup', t.recCleanup, `<dl class="hx-kvs">${kv(t.cleaned, tri(t, run.cleaned))}</dl>`, run.cleaned === true ? 'ok' : 'unk'),
      record(t, 'answer', t.recAnswer, `<dl class="hx-kvs">${kv(t.output, `<span lang="zh-CN">${esc(run.output)}</span>`)}${kv(t.matched, tri(t, run.matched))}</dl>`, run.matched ? 'ok' : 'bad'),
      record(t, 'evidence', t.recEvidence, `<ul class="hx-list"><li>${code(`${s.from}:${s.line}`)} · <a href="${c.link('code')}">${t.step.code} →</a></li><li>${code(`${s.document}:${s.ruleLine}`)} · <a href="${c.link('rule')}">${t.step.rule} →</a></li></ul>`, 'ok'),
    ];
    return `<p class="hx-lead">${t.observeLead}</p>
      <ol class="hx-records">${records.join('')}</ol>
      <h3>${t.readback}</h3>
      <dl class="hx-kvs is-grid">
        ${kv(t.called, tri(t, run.called))}
        ${kv(t.succeeded, tri(t, run.succeeded))}
        ${kv(t.matched, tri(t, run.matched))}
      </dl>
      ${idTable(c, [run.alias])}`;
  }

  function reviewCard(c, v) {
    const { t, dto, review } = c;
    const run = dto[v];
    const state = review[v];
    const tone = state === 'approved' ? 'ok' : state;
    const actions = REVIEW_STATES.map((op) => `<button type="button" class="hx-btn${op === 'rejected' ? ' is-danger' : ''}" data-review="${v}:${op}" data-fk="r:${v}:${op}" aria-pressed="${state === op}">${t.act[op]}</button>`).join('');
    return `<li class="hx-batch is-${tone}${c.version === v ? ' is-current' : ''}" data-batch="${v}" data-review-state="${state}">
      <div class="hx-batch-head">
        <strong>${esc(t.batch(run.alias))}</strong>
        <span class="hx-chip is-${tone}">${t.reviewState[state]}</span>
      </div>
      <h4>${t.handover}</h4>
      <dl class="hx-kvs is-grid">
        ${kv(t.called, tri(t, run.called))}
        ${kv(t.succeeded, tri(t, run.succeeded))}
        ${kv(t.matched, tri(t, run.matched))}
      </dl>
      <dl class="hx-kvs">
        ${kv(t.sourceRun, `<code class="hx-long">${esc(syntheticId(dto, 'observe', run.alias))}</code>`)}
        ${kv(t.warning, v === 'before' ? t.warnBefore : t.warnAfter)}
        ${kv(t.excluded, t.excludedList)}
      </dl>
      <div class="hx-actions" role="group" aria-label="${esc(t.batch(run.alias))}">
        ${actions}
        <button type="button" class="hx-btn is-ghost" data-review="${v}:reset" data-fk="r:${v}:reset">${t.act.reset}</button>
      </div>
    </li>`;
  }

  function panelReview(c) {
    const { t, version, review } = c;
    if (version === 'missing') return `<p class="hx-lead">${t.reviewLead}</p><div class="hx-state is-empty" data-state="empty"><h3>${t.emptyTitle}</h3><p>${t.reviewNone}</p></div>`;
    if (!RUN_VERSIONS.includes(version)) return emptyState(c);
    const gate = reviewGate(review);
    return `<p class="hx-lead">${t.reviewLead}</p>
      ${note('info', t.reviewMemory)}
      <ul class="hx-batches">${RUN_VERSIONS.map((v) => reviewCard(c, v)).join('')}</ul>
      <div class="hx-gate is-${gate === 'approved' ? 'ok' : gate}" role="status" aria-live="polite" data-gate="${gate}">
        <strong>${t.gateTitle}</strong>
        <p>${t.gate[gate]}</p>
        <div class="hx-actions">
          ${gate === 'approved' ? `<a class="hx-btn is-primary" href="${c.link('compare')}">${t.gateLink} →</a>` : ''}
          <button type="button" class="hx-btn is-ghost" data-review="all:reset" data-fk="r:all:reset">${t.resetAll}</button>
        </div>
      </div>`;
  }

  function counterCards(c) {
    const { t, dto } = c;
    const ce = dto.counterexamples;
    const text = {
      unknown: t.counterCards.unknown,
      missing: t.counterCards.missing(esc(ce.missing.valid)),
      changed: t.counterCards.changed(esc(ce.changedRule.reason)),
    };
    return `<h3>${t.counterTitle}</h3>
      <ul class="hx-counters">${Object.keys(text).map((v) => `<li><a href="${c.link('conclusion', v)}"><b>${t.version[v][0]}</b><span>${text[v]}</span><i aria-hidden="true">→</i></a></li>`).join('')}</ul>`;
  }

  function panelCompare(c) {
    const { t, dto, version, review } = c;
    const ce = dto.counterexamples;
    if (version === 'unknown') {
      return `<p class="hx-lead">${t.compareLead}</p><div class="hx-state is-unk" data-state="unknown"><h3>${t.tone.unk}</h3><p>${t.cmpUnknown}</p></div>`;
    }
    if (version === 'missing') {
      return `<p class="hx-lead">${t.compareLead}</p>
        <dl class="hx-kvs is-grid" data-state="missing">
          ${kv(t.called, tri(t, ce.missing.called, 'missing'))}
          ${kv(t.succeeded, tri(t, ce.missing.succeeded, 'missing'))}
          ${kv(t.matched, tri(t, ce.missing.matched, 'missing'))}
          ${kv(t.valid, `<b class="hx-num">${esc(ce.missing.valid)}</b>`)}
        </dl>
        ${note('unk', t.cmpMissing)}`;
    }
    if (version === 'changed') {
      return `<p class="hx-lead">${t.compareLead}</p>
        <dl class="hx-kvs is-grid" data-state="incomparable">
          ${kv(t.comparable, tri(t, ce.changedRule.comparable))}
          ${kv(t.reason, `<code class="hx-long">${esc(ce.changedRule.reason)}</code>`)}
        </dl>
        ${note('unk', t.cmpChanged)}`;
    }
    const gate = reviewGate(review);
    if (gate !== 'approved') {
      return `<p class="hx-lead">${t.compareLead}</p>
        <div class="hx-state is-${gate}" data-state="locked-${gate}">
          <h3>${t.lockedTitle[gate]}</h3>
          <p>${t.lockedBody}</p>
          <a class="hx-btn" href="${c.link('review')}">← ${t.lockedLink}</a>
        </div>
        ${counterCards(c)}`;
    }
    const cmp = dto.comparison;
    const b = dto.before;
    const a = dto.after;
    const row = (label, x, y) => `<tr><th scope="row">${label}</th><td>${x}</td><td>${y}</td></tr>`;
    return `<p class="hx-lead">${t.compareLead}</p>
      <div class="hx-verdict is-ok" data-state="compared">
        <span class="hx-chip is-ok">Eval</span>
        <p class="hx-verdict-main">${t.verdict}</p>
        <p class="hx-verdict-sub">${t.sAfter}</p>
      </div>
      <dl class="hx-tiles">${['valid', 'fixed', 'regression', 'incomparable'].map((k) => `<div class="hx-tile${cmp[k] ? ' is-on' : ''}" data-counter="${k}"><dt>${t.counters[k]}</dt><dd>${esc(cmp[k])}</dd></div>`).join('')}</dl>
      <div class="hx-table-wrap"><table class="hx-table">
        <thead><tr><th scope="col">${t.field}</th><th scope="col">${t.version.before[0]} · ${code(b.alias)}</th><th scope="col">${t.version.after[0]} · ${code(a.alias)}</th></tr></thead>
        <tbody>
          ${row(t.called, tri(t, b.called), tri(t, a.called))}
          ${row(t.succeeded, tri(t, b.succeeded), tri(t, a.succeeded))}
          ${row(t.matched, tri(t, b.matched), tri(t, a.matched))}
          ${row(t.output, `<span lang="zh-CN">${esc(b.output)}</span>`, `<span lang="zh-CN">${esc(a.output)}</span>`)}
        </tbody>
      </table></div>
      ${counterCards(c)}
      ${idTable(c, [b.alias, a.alias])}`;
  }

  const PANELS = { conclusion: panelConclusion, code: panelCode, rule: panelRule, run: panelRun, observe: panelObserve, review: panelReview, compare: panelCompare };

  /* ---------- 外壳 ---------- */
  function renderHeader(t, route) {
    const langs = LANGS.map((l) => `<a href="${formatRoute({ ...route, lang: l })}" data-fk="l:${l}" lang="${T[l].htmlLang}"${l === route.lang ? ' aria-current="true"' : ''}>${l === 'zh' ? '中文' : 'EN'}</a>`).join('');
    return `<a class="hx-skip" href="#panel" data-skip>${t.skip}</a>
      <header class="hx-top">
        <div class="hx-top-inner">
          <a class="hx-brand" href="${SITE_HOME}" aria-label="${t.brandBack}">
            <img src="../assets/favicon.svg" alt="" width="28" height="28" />
            <strong>Elpis</strong>
          </a>
          <span class="hx-top-name">${t.demoName}</span>
          <span class="hx-badge" role="note" data-synthetic>${t.badge}</span>
          <nav class="hx-lang" aria-label="${t.langNav}" data-rove>${langs}</nav>
        </div>
      </header>`;
  }

  function renderVersions(t, route) {
    const link = (v) => `<a class="hx-version is-${v}" href="${formatRoute({ ...route, version: v })}" data-fk="v:${v}"${v === route.version && !route.notFound ? ' aria-current="true"' : ''}><b>${t.version[v][0]}</b><span>${t.version[v][1]}</span></a>`;
    return `<nav class="hx-versions" aria-label="${t.versionNav}" data-rove>
        <div class="hx-version-group"><span class="hx-group-label">${t.groupMain}</span><div>${RUN_VERSIONS.map(link).join('')}</div></div>
        <div class="hx-version-group is-counter"><span class="hx-group-label">${t.groupCounter}</span><div>${VERSIONS.filter((v) => !RUN_VERSIONS.includes(v)).map(link).join('')}</div></div>
      </nav>`;
  }

  function renderSteps(t, route, review) {
    return `<nav class="hx-steps" aria-label="${t.stepNav}" data-rove>
      <ol>${STEPS.map((s, i) => {
        const tone = stepTone(route.version, s, review);
        return `<li><a href="${formatRoute({ ...route, step: s })}" data-fk="s:${s}"${s === route.step && !route.notFound ? ' aria-current="step"' : ''}>
          <span class="hx-step-no">${i + 1}</span>
          <span class="hx-step-text"><b>${t.step[s]}</b><small>${PRODUCT[s] || t.productOf[s]}</small></span>
          <span class="hx-step-q">${t.stepQ[s]}</span>
          <span class="hx-step-tone is-${tone}"><span class="hx-dot is-${tone}" aria-hidden="true"></span>${t.tone[tone]}</span>
        </a></li>`;
      }).join('')}</ol>
    </nav>`;
  }

  function renderPanel(t, route, state) {
    if (route.notFound) {
      return `<section class="hx-panel" id="panel" tabindex="-1" aria-labelledby="panel-h">
        <div class="hx-state is-empty" data-state="not-found">
          <h2 id="panel-h">${t.nfTitle}</h2>
          <p>${t.nfBody}</p>
          <a class="hx-btn is-primary" href="${formatRoute({ lang: route.lang, ...DEFAULT_ROUTE })}">${t.nfLink} →</a>
        </div>
      </section>`;
    }
    const { version, step } = route;
    const c = {
      t, dto: state.dto, version, review: state.review,
      link: (s, v) => formatRoute({ lang: route.lang, version: v || version, step: s }),
    };
    const i = STEPS.indexOf(step);
    const up = UPSTREAM[step];
    const chain = step === 'conclusion' ? '' : `<div class="hx-chain" data-chain>
        ${up.length
    ? `<span>${t.upstream}</span>${up.map((s) => `<a class="hx-btn is-small" href="${c.link(s)}"><span aria-hidden="true">← </span>${t.step[s]} · ${PRODUCT[s] || t.productOf[s]}</a>`).join('')}`
    : `<span>${t.sourceEnd}</span>`}
        <a class="hx-btn is-small is-ghost" href="${c.link('conclusion')}" data-back>↩ ${t.backToConclusion}</a>
      </div>`;
    return `<section class="hx-panel" id="panel" tabindex="-1" aria-labelledby="panel-h" data-version="${version}" data-step="${step}">
      <header class="hx-panel-head">
        <span class="hx-eyebrow">${i + 1} / ${STEPS.length} · ${PRODUCT[step] || t.productOf[step]}</span>
        <h2 id="panel-h">${t.step[step]}<small>${t.version[version][0]}</small></h2>
        <p class="hx-role" data-role><b>${t.stepQ[step]}</b><span>${t.role[step]}</span></p>
      </header>
      ${PANELS[step](c)}
      ${chain}
      <nav class="hx-pager" aria-label="${t.prev} / ${t.next}">
        ${i > 0 ? `<a class="hx-btn" href="${c.link(STEPS[i - 1])}" rel="prev"><span aria-hidden="true">← </span>${t.prev}：${t.step[STEPS[i - 1]]}</a>` : '<span></span>'}
        ${i < STEPS.length - 1 ? `<a class="hx-btn is-primary" href="${c.link(STEPS[i + 1])}" rel="next">${t.next}：${t.step[STEPS[i + 1]]}<span aria-hidden="true"> →</span></a>` : ''}
      </nav>
    </section>`;
  }

  function renderFooter(t) {
    const guide = GUIDE.published
      ? `<a href="../index.html#${GUIDE.route}">${t.guide} →</a>`
      : `<span class="hx-muted" data-guide="pending">${t.guidePending}</span>`;
    return `<footer class="hx-foot">
      <h2>${t.journeys}</h2>
      <ul class="hx-journeys">
        <li><b>${t.j1[0]}</b><p>${t.j1[1]}</p></li>
        <li><b>${t.j2[0]}</b><p>${t.j2[1]}</p>${guide}</li>
        <li><b>${t.j3[0]}</b><p>${t.j3[1]}</p></li>
      </ul>
      <p class="hx-products"><span>${t.products}</span>${PRODUCT_LINKS.map(([name, href]) => `<a href="${href}" target="_blank" rel="noopener">${name} ↗</a>`).join('')}</p>
      <p class="hx-foot-note">${t.badge} · ${t.footNote}</p>
    </footer>`;
  }

  function renderStory(t, dto) {
    const s = dto.after.summary;
    const items = t.story(esc(s.count), esc(s.thresholdMs), esc(dto.before.output));
    return `<section class="hx-story" aria-label="${t.storyLabel}" data-story>
      <ol>${items.map(([title, text], i) => `<li><span class="hx-story-no" aria-hidden="true">${i + 1}</span><div><strong>${title}</strong><p>${text}</p></div></li>`).join('')}</ol>
      <details class="hx-details hx-gloss">
        <summary>${t.glossTitle}</summary>
        <dl class="hx-details-body">${t.gloss.map(([term, text]) => `<div><dt>${term}</dt><dd>${text}</dd></div>`).join('')}</dl>
      </details>
    </section>`;
  }

  function renderBody(t, route, state) {
    if (state.status === 'loading') {
      return `<div class="hx-state is-loading" role="status" data-state="loading"><span class="hx-spinner" aria-hidden="true"></span><p>${t.loading}</p></div>`;
    }
    if (state.status === 'error') {
      return `<div class="hx-state is-bad" role="alert" data-state="error">
        <h2>${t.errTitle}</h2>
        <p>${t.errBody[state.error] || t.errBody.load}</p>
        <p class="hx-muted">${t.errFile}</p>
        <button type="button" class="hx-btn is-primary" data-retry data-fk="retry">${t.retry}</button>
      </div>`;
    }
    return `${renderStory(t, state.dto)}
      ${renderVersions(t, route)}
      <div class="hx-grid">
        ${renderSteps(t, route, state.review)}
        ${renderPanel(t, route, state)}
      </div>`;
  }

  function renderApp(state, route) {
    const t = T[route.lang];
    return `${renderHeader(t, route)}
      <main class="hx-main">
        <section class="hx-hero">
          <span class="hx-eyebrow">ELPIS HARNESS · ${t.demoName}</span>
          <h1>${t.h1}</h1>
          <p>${t.lead}</p>
        </section>
        ${renderBody(t, route, state)}
        <ul class="hx-caveats" aria-label="${t.caveatsLabel}" data-caveats>${t.caveats.map(([title, detail]) => `<li><b>${title}</b><span>${detail}</span></li>`).join('')}</ul>
      </main>
      ${renderFooter(t)}`;
  }

  function pageTitle(state, route) {
    const t = T[route.lang];
    if (state.status !== 'ready' || route.notFound) return t.docTitle;
    return `${t.step[route.step]} · ${t.version[route.version][0]} · ${t.docTitle}`;
  }

  return {
    LANGS, VERSIONS, STEPS, UPSTREAM, GUIDE, PRODUCT_LINKS, SITE_HOME, T,
    parseRoute, formatRoute, validate, syntheticId,
    defaultReview, applyReview, reviewGate, stepTone,
    renderApp, pageTitle,
  };
});
