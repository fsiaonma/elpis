// A worked example, with links to the runnable guide for independent checks.
export function workflow(arrow, {guide,tr}) {
  const layers = [
    ['guide/core','Core',tr('业务规则','Business rules'),tr('把授权与返回字段写在同一个业务操作里，<span>让接口和 Skill 复用它。</span>','Share authorization and result filtering between an endpoint and an agent skill.')],
    [tr('index.md#fig-architecture','index'),'Application Runtime',tr('全栈应用','Web apps'),tr('用 Vite 和 Vue 构建页面，<span>用 NestJS 组织接口与后台任务。</span>','Build pages with Vite and Vue. Run endpoints and background jobs with NestJS.')],
    [tr('ai/overview','guide/first-agent'),'Agent Runtime',tr('应用内 Agent','In-app agents'),tr('按需配置模型和工具，<span>在服务端检查每次调用的权限。</span>','Choose a model and tools when needed. Check access on the server at every call.')],
  ];
  const tools = [['context','Context'],['repomap','RepoMap'],['observe','Observe'],['eval','Eval'],['sandbox','Sandbox']];
  return `<section class="wrap workflow">
  <div>
    <p class="kicker">AI WORKFLOW</p>
    <h2>${tr('“已完成”就算查到了吗？','What did “done” actually mean?')}</h2>
    <p class="lead">${tr('在离线 Agent 模板里，先查权限，再核对库存和回答。','In the offline agent starter, check who can read stock and whether the reply matches what the service read.')}</p>
    <ol class="delivery-steps">
      <li><code>./node_modules/.bin/elpis delivery stock.read --plan</code>${tr('只读查看候选调用方和建议测试。','Inspect possible callers and suggested tests without running them.')}</li>
      <li><code>npm run delivery</code>${tr('审核快照与脚本，获准后再运行。结果仅覆盖合成数据。','Review the snapshot and scripts first. With permission, run the checks on synthetic data.')}</li>
    </ol>
    <a class="read-on" href="${tr("./stock-demo.html","../../stock-demo.html")}">${tr("45 秒演示","45 s walkthrough")} ${arrow}</a>
    <a class="read-on" href="${guide}#guide/codex-3.1.md">${tr('跟着步骤验证','Run the checks')} ${arrow}</a>
    <a class="read-on" href="${guide}#guide/ai-maintenance.md">${tr('排查错误回答','Trace the answer')} ${arrow}</a>
  </div>
  <div class="receipt">
    <div><strong>stock.read</strong><span>${tr('合成数据 · 预期结果','Sample · expected results')}</span></div>
    <dl>
      <div><dt>${tr('无权限','Denied')}</dt><dd>${tr('拒绝请求，读取 0 次','Request refused, zero reads')}</dd></div>
      <div><dt>${tr('授权后','Allowed')}</dt><dd>${tr('读到 7 件，回答“已完成”','Read 7 units, replied “done”')}<code>answer-mismatch</code></dd></div>
      <div><dt>${tr('修复后','Fixed')}</dt><dd>${tr('按工具结果回答“A1 库存 7”','Reported 7 units of A1 from the tool result')}<code>passed (fixed)</code></dd></div>
    </dl>
  </div>
</section>
<section class="wrap layers">
  <p class="kicker">FRAMEWORK</p>
  <h2>${tr('从一个业务操作到完整应用','From one operation to a full app')}</h2>
  <div class="layer-list">${layers.map(([path,name,label,text]) => `<a href="${guide}#${path.includes('#') ? path : path+'.md'}"><span>${name} ${arrow}</span><h3>${label}</h3><p>${text}</p></a>`).join('\n')}</div>
  <div class="framework-tools"><strong>${tr('开发与维护','Development tools')}</strong>${tools.map(([id,name]) => `<a href="${guide}#${id === 'sandbox' ? 'ai' : 'guide'}/${id}.md">${name}</a>`).join('')}</div>
</section>
<section class="wrap start">
  <h2>${tr('构建第一个页面','Build your first page')}</h2>
  <p>${tr('准备 Node.js 22.12+ 和一个空目录。问候示例无需模型密钥或数据库。','Start with Node.js 22.12+ and an empty directory. The greeting example runs without API keys or a database.')}</p>
  <div class="go"><a href="${guide}#guide/quick-start.md">${tr('快速开始','Get started')} ${arrow}</a><a href="${guide}#guide/adopt.md">${tr('接入已有项目','Use an existing app')}</a></div>
</section>`;
}
