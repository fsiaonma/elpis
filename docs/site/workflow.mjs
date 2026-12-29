// A worked example, with links to the runnable guide for independent checks.
export function workflow(arrow) {
  const layers = [
    ['guide/core','Core','业务规则','把授权与返回字段写在同一个业务操作里，让接口和 Skill 复用它。'],
    ['index.md#fig-architecture','Application Runtime','全栈应用','用 Vite 和 Vue 构建页面，用 NestJS 组织接口与后台任务。'],
    ['ai/overview','Agent Runtime','应用内 Agent','按需配置模型和工具，在服务端检查每次调用的权限。'],
  ];
  const tools = [['context','Context'],['repomap','RepoMap'],['observe','Observe'],['eval','Eval'],['sandbox','Sandbox']];
  return `<section class="wrap workflow">
  <div>
    <p class="kicker">AI WORKFLOW</p>
    <h2>“已完成”就算查到了吗？</h2>
    <p class="lead">让编程助手检查一次库存查询。先找出谁有权读取，再对照服务端记录和最终回答，看看改动修复了什么。</p>
    <a class="read-on" href="#guide/ai-maintenance.md">复现库存示例 ${arrow}</a>
    <a class="read-on" href="#guide/collaboration.md">查看协作对话 ${arrow}</a>
  </div>
  <div class="receipt">
    <div><strong>stock.read</strong><span>合成数据 · 预期结果</span></div>
    <dl>
      <div><dt>无权限</dt><dd>拒绝请求，读取 0 次</dd></div>
      <div><dt>授权后</dt><dd>读到 7 件，回答“已完成”<code>answer-mismatch</code></dd></div>
      <div><dt>修复后</dt><dd>按工具结果回答“A1 库存 7”<code>passed (fixed)</code></dd></div>
    </dl>
  </div>
</section>
<section class="wrap layers">
  <p class="kicker">FRAMEWORK</p>
  <h2>从一个业务操作到完整应用</h2>
  <div class="layer-list">${layers.map(([path,name,label,text]) => `<a href="#${path.includes('#') ? path : path+'.md'}"><span>${name} ${arrow}</span><h3>${label}</h3><p>${text}</p></a>`).join('\n')}</div>
  <div class="tools"><strong>开发与维护</strong>${tools.map(([id,name]) => `<a href="#${id === 'sandbox' ? 'ai' : 'guide'}/${id}.md">${name}</a>`).join('')}</div>
</section>
<section class="wrap start">
  <h2>构建第一个页面</h2>
  <p>准备 Node.js 22.12+ 和一个空目录。问候示例无需模型密钥或数据库。</p>
  <div class="go"><a href="#guide/quick-start.md">快速开始 ${arrow}</a><a href="#guide/adopt.md">接入已有项目</a></div>
</section>`;
}
