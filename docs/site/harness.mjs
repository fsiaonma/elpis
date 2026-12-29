export function harnessPage(ctx, header, head, style) {
  const { tr, root, en, guide, gallery } = ctx;
  const title = tr('回答对了吗？','Did the answer hold up?');
  const intro = tr('同一篇新闻有两条链接。看 AI Radar 如何合并它们，再核对助手说了什么。',
    'Two links point to one story. See how AI Radar merges them, then check the assistant’s answer.');
  const cases = [
    ['wrong',tr('修复前','Before'),'answer-mismatch',tr('已完成','Done'),
      tr('去重结果正确。回答漏了条数和首次发现时间。','The merge worked. The answer omitted the count and the first observation time.')],
    ['fixed',tr('修复后','After'),'passed',tr('1 条 · 2026-12-14 12:00 UTC','1 story · 14 Dec 2026, 12:00 UTC'),
      tr('回答使用实际返回值。对象、权限范围和两个字段都通过核对。','The answer uses the actual result. The target, scope and both fields match the rule.')],
    ['denied',tr('拒绝访问','Denied'),'denied',tr('未授权','Access denied'),
      tr('调用者无权读取样例。模型传入的许可无效，业务函数没有执行。','The caller lacks access. Permission supplied by the model has no effect. The business function never runs.')]
  ];
  const methods = [
    ['RepoMap', 'guide/repomap.md',tr('谁调用了排序函数？','Who calls the ranking function?'),
      tr('lib/store.mjs 直接引用 lib/rank.mjs。在 Radar 仓库运行严格检查，可发现扫描范围内新增的直接引用。',
        'lib/store.mjs imports lib/rank.mjs directly. Run the strict check in Radar to find new direct callers in scope.'),'node_modules/.bin/elpis capability impact radar.rank --strict'],
    ['Context','guide/context.md',tr('两条链接为何算一条？','Why count one story?'),
      tr('跟踪参数和锚点不改变新闻身份。保留首次发现时间。业务参数不同的链接仍要分开。',
        'Ignore tracking parameters and fragments. Keep the earliest observation. A different business parameter still identifies a separate item.'),'sdd/elpis-3/business.md'],
    ['Observe','guide/observe.md',tr('授权后实际做了什么？','What happened after authorization?'),
      tr('先确认记录已保存。授权后一次读取，步骤成功。拒绝时步骤失败、读取为零。只有服务端可查看完整授权记录。',
        'Confirm persistence first. One read succeeds when authorized. Denial fails the step with zero reads. Full access records stay on the server.'),'TraceService.flush → observeCapabilityRun'],
    ['Eval','guide/eval.md',tr('数据正确就够了吗？','Is correct data enough?'),
      tr('对照独立规则，分别核对对象、权限、返回字段和回答。缺少审核或取数证据时，不能判定已经修复。',
        'Check target, scope, result and answer against an independent rule. Without review or access evidence, a fix cannot be confirmed.'),'compareCapabilityRuns'],
    ['Sandbox','ai/sandbox.md',tr('这里需要容器吗？','Does this example use a container?'),
      tr('本例只运行固定数据的业务函数。若需隔离任务，由服务端登记命令并在授权后显式调用本机 Docker。失败时禁止在宿主机重试。',
        'This example only processes fixed data. For isolated work, register a server-side task and explicitly invoke local Docker after authorization. Never retry on the host.'),'createSandbox']
  ];
  return `<!doctype html>
<html lang="${tr('zh-CN','en')}">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Harness · ${title} · Elpis</title>
  <meta name="description" content="${intro}">
  ${head}
  <link rel="icon" href="${root}assets/favicon.svg">
  <link rel="stylesheet" href="${root}site/site.css?v=${style}">
</head>
<body class="site collection lab">
${header}
<main class="wrap">
  <p class="eyebrow">ELPIS HARNESS &nbsp; / &nbsp; AI RADAR</p>
  <h1>${title}</h1><p>${intro}</p>
  <div class="workbench">
    <section class="inputs"><h2>radar.rank</h2>
      <p>${tr('输入链接','Input links')}</p>
      <code>/posts/new?a=1</code><code>/posts/new?a=1<mark>&amp;utm_source=test#read</mark></code>
      <p>${tr('独立预期','Expected result')}</p>
      <strong>${tr('1 条新闻','1 story')}</strong>
      <time datetime="2026-12-14T12:00:00Z">2026-12-14 12:00 UTC</time>
    </section>
    <fieldset><legend>${tr('切换记录','Choose a run')}</legend>
      ${cases.map(([id,label],i)=>`<input id="${id}" type="radio" name="case"${i===0?' checked':''}><label for="${id}">${label}</label>`).join('')}
      ${cases.map(([id,,status,answer,note])=>`<section class="verdict" data-case="${id}">
        <p>${id==='denied'?tr('读取 0 次 · 步骤失败','0 reads · step failed'):tr('读取 1 次 · 步骤成功','1 read · step completed')}</p>
        <h2>${answer}</h2><code>${status}</code><p>${note}</p>
      </section>`).join('')}
    </fieldset>
  </div>
  <p class="caption">${tr('合成样例的摘要。切换记录只改变本页显示，不调用模型、后端或容器。','Summarized fixture results. Switching runs changes only this page. No model, backend or container runs.')}</p>
  <section class="method"><h2>${tr('如何复核这次回答','How to check the answer')}</h2>
    ${methods.map(([name,url,q,answer,command],i)=>`<details${i===0?' open':''}>
      <summary><span>0${i+1} &nbsp; ${name}</span>${q}</summary>
      <p>${answer}</p><code>${command}</code>
      <a href="${guide+'#'+url}">${tr('阅读指南','Developer guide')} ↗</a></details>`).join('')}
  </section>
  <aside><a href="https://github.com/fsiaonma/elpis-radar/tree/main/scripts/business">${tr('在 Radar 中复跑','Reproduce in Radar')} ↗</a><code>npm run verify:business</code></aside>
</main>
<footer class="wrap"><a href="${gallery}">Applications</a>
<a data-legacy href="${root}harness/index.html#/${en?'en':'zh'}/after/compare">${tr('2.2 历史演示','Legacy 2.2 demo')}</a></footer>
</body></html>
`;
}
