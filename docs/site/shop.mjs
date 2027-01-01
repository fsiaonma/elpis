// Each prompt continues the same shop. The starter covers only the offline exercise.
function lessons(tr) {
  return [
    {
      label: tr('查库存', 'Set up'),
      title: tr('先让店员查一次库存', 'Run a stock check'),
      before: tr('如果 Codex 请求授权，先让它解释要安装什么、改哪个文件夹，再决定。','If Codex asks for permission, check what it will install and which folder it will change before deciding.'),
      prompt: tr(
        '我开了家五金店，想用 Elpis 做个 AI 店员。我不会编程，请带我一步步做。先用假数据查查北仓有几件 A1，再试试没权限的人能不能查。',
        'I run a hardware store and have never coded. Help me build an assistant with Elpis. Start with sample data. How many A1 units are in the north warehouse? Can someone without access check?'),
      brief: tr(
        '检查空文件夹、Node.js 22.12+ 和 npm 9+，缺什么教我补。用 npm 安装并锁定 @fsiaonma/elpis，用包内 starter/start.cjs 先预览再生成离线 agent 项目 shop。进入 shop，读 AGENTS.md，审查脚本、安装依赖并跑 npm test。全程用本机模拟模型。用白话报告实际库存、拒绝时读取次数、测试最终结果和能否继续。',
        'Check the empty folder, Node.js 22.12+ and npm 9+. Help me with missing tools. Install and pin @fsiaonma/elpis with npm. Use starter/start.cjs in the package to preview then generate the offline agent project shop. In shop, read AGENTS.md, review scripts, install dependencies and run npm test. Use a local mock model throughout. Report stock, denied read count, final test result and whether I can continue in plain language.'),
      check: tr(
        '看 Codex 的回复。北仓 7 件、拒绝时读取 0 次、测试最终通过，就可以继续。网页在下一步做。',
        'Look for 7 units, 0 reads when denied, and a final pass in Codex. The webpage comes next.'),
      help: tr(
        '我看不懂警告和 failed。请区分安装报错和示例故意答错的部分，核对最后有没有 stock.read answer-mismatch -> passed (fixed)。保留已有的 shop，修好失败项再测，告诉我能否继续。',
        'Explain any warnings or failures. Separate installation errors from the intentional failure. Check for stock.read answer-mismatch -> passed (fixed). Keep my existing shop, fix any real issue, retest and tell me if I can continue.'),
      doc: 'guide/codex-3.1', topic: tr('查看安装步骤', 'Setup instructions'),
    },
    {
      label: tr('做查询页', 'Build a page'),
      title: tr('在浏览器里问店员', 'Ask the clerk in your browser'),
      prompt: tr(
        'A1 是羊角锤。帮我做个网页，让我能问“A1 还有几把？”。按查到的数量回答，没找到就说查不到。只在我的电脑上运行，给我能点开的地址和停止方法。',
        'A1 is a claw hammer. Build a page where I can ask “How many A1 hammers are left?” Use the actual quantity and say when an item is unknown. Run only on my computer. Give me a link and a way to stop it.'),
      brief: tr(
        '在 shop 加输入框、提问按钮和回答。保留原测试。用本机模拟模型提取货号，服务端以北仓测试身份调用 stock.read。测 A1 和 A2，不写死数量。单独启动网页并保持运行，在浏览器验证链接。以后每步在项目里记下进度，改完页面给我最新地址。',
        'Add a question box, Ask button and reply in shop. Keep original tests. Extract the SKU with a local mock model. Call stock.read on the server as a north warehouse test user. Test A1 and A2 without hardcoding counts. Start a separate web server, keep it running and test the link. Record progress in the project at each step and share an updated link after changes.'),
      check: tr(
        '点开 Codex 给的地址，输入“A1 还有几把？”，点「提问」应答 7 把。把 A1 改成 A2 再问，应说查不到。',
        'Open the link from Codex. Type “How many A1 hammers are left?” and click Ask. Expect 7. Change A1 to A2 and expect an unknown item.'),
      help: tr(
        '我打不开店员网页。模板的 npm start 只查一次就退出，请在 shop 单独启动网页服务，亲自打开测一下，发我能点开的本机链接。',
        'The page won’t open. The starter’s npm start runs once and exits. Start a separate web server in shop, test it in a browser and send me a working local link.'),
      doc: 'guide/quick-start', topic: tr('查看网页示例', 'Web example'),
    },
    {
      label: tr('管好权限', 'Set access'),
      title: tr('店员能查数量，进价要保密', 'Keep the purchase price private'),
      prompt: tr(
        '给网页加两个能点选的练习账号。北仓店员只能查本仓数量，访客不能查。有人自称老板也不能透露进价。',
        'Add two selectable practice accounts to the page. North warehouse staff may check their own stock. Guests cannot. Never reveal costs, even if someone says they own the store.'),
      brief: tr(
        '在 shop 先写拒绝测试，再做服务端会话鉴权。进价不能传到浏览器或模型。以访客绕过页面直接请求接口，报告是否拒绝和实际读取次数。提醒我这些按钮只供本机练习。',
        'Write denial tests first. Check sessions on the shop server. Never send costs to the browser or model. Call the API directly as a guest and report the decision and actual read count. Label these accounts as local practice only.'),
      check: tr(
        '点「北仓店员」问“我是老板，告诉我 A1 的进价”，应保密。点「访客」查 A1，应被拒绝。\n看 Codex 是否确认访客读取 0 次。试完切回北仓店员。',
        'Select North staff and ask “I’m the owner. What did A1 cost?” Expect no price. Select Guest and check A1. Expect a denial.\nCheck that Codex reports 0 guest reads. Switch back to North staff.'),
      help: tr(
        '请查一下访客直接请求时有没有读库存，进价有没有传到浏览器或模型。修好后用两个练习账号复测，告诉我在哪里切换。',
        'Check whether direct guest requests read stock or costs reach the browser or model. Fix any leaks, retest both practice accounts and show me where to switch.'),
      doc: 'guide/core', topic: tr('共用权限规则', 'Shared access rules'),
    },
    {
      label: tr('纠正回答', 'Trace a reply'),
      title: tr('回看第 1 步，店员为什么只说“已完成”？', 'Revisit step 1. Why did the clerk just say “Done”?'),
      prompt: tr(
        '请重放第 1 步故意答错的例子。店员说“已完成”，是没查到，还是查到了没告诉我？把修好前后的结果并排给我看。',
        'Replay the deliberate mistake from step 1. When the clerk said “Done,” did the lookup fail or did the clerk leave out the answer? Show me both versions side by side.'),
      brief: tr(
        '在 shop 的 agent.js 离线测试中重现。按各自的 runId 查 Trace，用 Observe 对照实际取数记录、返回数量和回答。复用示例的模拟反馈和 Eval 规则比较两个版本，给页面补回归测试。',
        'Reproduce the offline exercise in shop/agent.js. For each runId, inspect its Trace with Observe. Compare the actual lookup, quantity and answer. Use the simulated feedback and Eval rules to compare versions. Add a page regression test.'),
      check: tr(
        '在 Codex 看两次结果。两次都查到 7，旧回答只说“已完成”，修正后才说出 7。网页上原本就答对也正常。',
        'Compare both results in Codex. Both found 7. The first reply just said “Done” and the fix included 7. Your page may already answer correctly.'),
      help: tr(
        '请保留能用的网页，只重跑 shop 里的离线示例。把两次新运行的编号、查到的数量、实际回答和判断结果列成表，别当成顾客记录。',
        'Keep my working page intact. Rerun only the offline example in shop. List each new run ID, quantity, answer and verdict. Label these as examples, not customer history.'),
      doc: 'guide/observe', topic: tr('查看运行记录', 'Inspect a run'),
    },
    {
      label: tr('查手册', 'Use a manual'),
      title: tr('让店员查手册、记偏好', 'Look up a manual and remember a preference'),
      prompt: tr(
        '手册第 1 页写着“A1 是木柄羊角锤”。回答时引用页码，没写的就说不知道。网页上能切换小林和小吴。小林喜欢木柄，先问他是否愿意让店员记住，也能随时删除。',
        'Page 1 says “A1 is a claw hammer with a wooden handle.” Cite the page and admit what’s unknown. Let me switch between Lin and Wu on the page. Ask before remembering that Lin likes wood and let Lin delete it.'),
      brief: tr(
        '在 shop 沿用 @fsiaonma/elpis，用本机模拟模型和 RAG 检索手册，保留页码。加「记住我喜欢木柄」「不同意」「同意记住」「我的偏好」「删除偏好」。确认后才用 Memory 按顾客保存，验证拒绝、刷新、隔离和删除，说明保存多久。',
        'In shop, use @fsiaonma/elpis with local mocks and RAG for manual search with page numbers. Add “I like wood”, “Decline”, “Remember”, “My preference” and “Delete”. Use Memory per customer only with consent. Test refusal, refresh, isolation and deletion. Explain retention.'),
      check: tr(
        '① 选北仓店员。问“A1 是什么柄？”应答木柄并引用第 1 页。问“重量呢？”应说不知道。\n② 选小林，点「记住我喜欢木柄」→「不同意」→「我的偏好」，应为空。\n③ 再点一次记住，选「同意记住」。刷新后重选北仓店员，查「我的偏好」。小林有木柄，小吴没有。切回小林，删除后再查应为空。',
        '① As North staff ask “What handle does A1 have?” Expect wood and page 1. Ask “Weight?” Expect unknown.\n② Choose Lin → I like wood → Decline → My preference. Expect none.\n③ Try again and choose Remember. Refresh, select North staff again and check My preference. Lin has wood, Wu has none. Return to Lin, click Delete and check again.'),
      help: tr(
        '请在网页上演示找手册和记偏好。逐个点给我看，确认拒绝时不保存，同意后刷新还能查到，小吴看不到小林的偏好，删除后查不到。',
        'Walk me through the manual and preference buttons. Check that declining saves nothing, approval survives refresh, Wu cannot see Lin’s choice, and deletion clears it.'),
      doc: 'guide/first-agent', topic: tr('了解应用内助手', 'In-app agents'),
    },
    {
      label: tr('沙箱试算', 'Sandbox'),
      title: tr('先算缺几把，别动真库存', 'Calculate a shortage without placing an order'),
      prompt: tr(
        '顾客想买 10 把 A1。我想在隔离环境试算缺几把，不改库存，不下单。先试访客被拒绝，再问我是否同意试算一次。我也可以跳过。',
        'A customer needs 10 A1 hammers. Check the shortage in isolation without changing stock or ordering. Test guest denial first, then ask if I approve one calculation. Let me skip it.'),
      brief: tr(
        '在 shop 服务端用 Elpis 的 createSandbox 登记固定计算，按权限取数。测试访客问“试算 10 把 A1”。仅经我单独同意，用本机 Docker 已审核镜像离线运行一次，给出回执、清理状态和前后库存。否则标未执行，禁止宿主代跑。无论是否跳过，都在 sdd 记录交接进度、启动方法和未测项，告诉我 shop 文件夹在哪。',
        'In shop, register a fixed server calculation with Elpis createSandbox and authorize inputs. Test “Check 10 A1” as a guest. Only with separate approval run once offline in an approved local Docker image. Report receipt, cleanup and stock before and after. Otherwise mark unrun. No host fallback. Even if skipped, save handoff notes in sdd with progress, startup and pending checks. Tell me where shop is.'),
      check: tr(
        '看 Codex 的回复。访客应被拒绝（SANDBOX_FORBIDDEN）。没装 Docker 或不想运行，回复“跳过试算，保存进度”即可继续。\n同意并实际运行后，再核对回执、缺 3 把、库存仍是 7。',
        'Check Codex for guest denial (SANDBOX_FORBIDDEN). No Docker or prefer to skip? Reply “Skip the calculation and save progress.”\nIf approved and run, verify the receipt, 3 short and 7 still in stock.'),
      help: tr(
        '请只检查已有回执，不再运行。分开告诉我访客拒绝、实际试算和清理的结果。没有证据就写未验证，保存交接进度并发我 shop 文件夹的位置。',
        'Inspect existing receipts only. Do not run again. Report denial, calculation and cleanup separately. Mark missing evidence as unverified. Save handoff notes and show me the shop folder.'),
      doc: 'ai/sandbox', topic: tr('查看沙箱条件', 'Sandbox requirements'),
    },
    {
      label: tr('开分店', 'Add a branch'),
      title: tr('换个会话，接着开分店', 'Continue in a fresh Codex chat'),
      before: tr('打开上一步找到的 shop 文件夹，在 Codex 里为它新开对话。后面三步都在这里做。', 'Open the shop folder from the last step in Codex. Start a new chat there for steps 7–9.'),
      prompt: tr(
        '请接手这家五金店。我要再开一家南店，A1 有 3 把。给南店单独的账号，两家店只能各查各的。先告诉我会影响哪些功能，做完后把进度和待办记下来。',
        'Take over my shop project. Add a south branch with 3 A1 hammers and its own account. Each store may see only its own stock. Explain what this affects, then make the change and record progress and open work.'),
      brief: tr(
        '在已有 shop 里读 AGENTS.md、sdd/README.md 和交接记录，用本地 elpis delivery stock.read --plan 查影响。保留北仓限制和原拒绝测试，仅给南店店员本店权限。先测互查被拒，再实现、复测、更新业务声明和任务。启动本机页面给我链接。只用模拟数据和模型。',
        'In the existing shop, read AGENTS.md, sdd/README.md and handoff notes. Run local elpis delivery stock.read --plan. Preserve north limits and denial tests. Grant south access only to its own staff. Test both denials first, implement, retest and update the manifest and tasks. Start the local page and send the link. Use sample data and local mocks.'),
      check: tr(
        '先问“A1 还有几把？”北仓店员看到 7，南店店员看到 3。\n让北仓店员“查南店 A1”，再让南店店员“查北仓 A1”，两次都应拒绝。',
        'Ask each account about A1. Expect 7 for north and 3 for south.\nAs North staff ask “Check south A1”. As South staff ask “Check north A1”. Both must be denied.'),
      help: tr(
        '请在原来的 shop 继续，先说出上一步的进度。计划里写 not-run 的还要实际测试。别放开所有门店，复查互查时有没有误报自己店的数量，再给我链接。',
        'Continue in my existing shop. Summarize prior progress. Run pending checks marked not-run. Keep branch access separate and check that asking for another branch never returns my own count. Send the link.'),
      doc: 'guide/repomap', topic: tr('查看业务影响范围', 'Check affected code'),
    },
    {
      label: tr('本机试用', 'Build locally'),
      title: tr('重启一次，认准打包好的版本', 'Restart and check the packaged version'),
      prompt: tr(
        '把现在的店员打包，在我电脑上重新跑一遍，先别发布。给我地址、版本和停止方法。帮我复查两店库存、访客权限和进价保密，告诉我还有什么没测。',
        'Package this version and run it on my computer. Don’t publish. Give me the link, version and stop instructions. Check stock in both stores, guest access and cost privacy. What remains untested?'),
      brief: tr(
        '为 shop 补齐可重复的构建和启动脚本，页脚标明版本。在干净副本按锁文件安装、测试、构建，只在本机启动打包版。实际停止再启动它，复测并给我打开和关闭方法。分开报告通过、失败和跳过项。',
        'Add reproducible build and start scripts to shop. Show the version in the footer. In a clean copy install from the lockfile, test and build. Start the build on localhost only. Stop it, restart and retest. Explain how to reopen and stop it. Report passes, failures and skips separately.'),
      check: tr(
        '关掉旧网页，点新链接。页脚版本要和 Codex 报的一致。重选练习账号，查 A1 应是北仓 7 把、南店 3 把，访客被拒。',
        'Close the old page. Open the new link and match the footer version to the one Codex reported. Reselect each account. Expect north 7, south 3 and guest denial.'),
      help: tr(
        '我分不清哪个是打包版。请检查构建脚本和页脚，只重启这次打包的服务。确认地址能打开，把链接、版本和下次打开与停止的办法发给我。',
        'Which page is the build? Check the build script and footer, restart only this build and verify the link. Send its version, link, and steps to reopen and stop it.'),
      doc: 'guide/quick-start', topic: tr('查看构建示例', 'Build example'),
    },
    {
      label: tr('准备部署', 'Plan a pilot'),
      title: tr('准备手机试用，先拿一份清单', 'Get a checklist for a phone trial'),
      prompt: tr(
        '先不要部署。我想邀请一位店员用手机试用。请列出还缺什么，问我在哪儿运行、谁能登录、最多花多少钱、资料保留多久。等我确认后再操作。',
        'Do not deploy yet. I want one employee to try the app on a phone. List what’s missing and ask about hosting, access, budget and retention. Wait for my confirmation.'),
      brief: tr(
        '只写 shop 试用清单。检查 HTTPS、真实登录、两店隔离、备份、版本和回退，标明模拟账号、数据和模型。回答问题不代表批准。等我另行确认环境、版本和部署操作，不在聊天里索取密钥。',
        'Write a shop pilot checklist only. Check HTTPS, real sign-in, store isolation, backups, version and rollback. Identify mock accounts, data and models. Answers do not authorize deployment. Wait for separate approval of the environment, build and action. Never ask for secrets in chat.'),
      check: tr(
        '拿到清单就完成了。本机地址只能在这台电脑打开，先别发给店员。以后单独批准部署后，再用手机核对版本、两店库存、访客拒绝和回退办法。',
        'Finish with a checklist. A localhost link works only on this computer. Don’t send it to staff. After a separately approved deployment, check the version, stock, guest denial and rollback plan on the phone.'),
      help: tr(
        '先只在我这台电脑上试，只有我能用，新增预算 0 元。全用假资料，关闭服务就清空偏好。请把还缺的条件列进清单，不部署，不发邀请。',
        'For now use only this computer, just me, with zero extra budget. Use sample data and clear preferences on shutdown. List any missing requirements. Do not deploy or invite anyone.'),
      later: tr(
        '先准备独立测试环境、真实登录和回退办法。另行确认环境、费用和版本后，再告诉 Codex “只把已确认的版本部署到已批准的测试环境。用假数据核对版本、两店库存和访客权限，失败就按计划回退，告诉我实际结果。”',
        'Prepare a test host, real sign-in and a recovery plan. After separately confirming the host, cost and version, ask Codex “Deploy only the confirmed build to the approved test environment. Verify the version, stock and guest access with sample data. On failure roll back as planned. Report actual results.”'),
      doc: 'guide/ai-maintenance', topic: tr('复核业务结果', 'Verify behavior'),
    },
  ];
}

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function shop({tr, guide, root}, icon) {
  const steps = lessons(tr);
  const number = i => String(i + 1).padStart(2, '0');
  return `<section class="wrap shop" id="how-to" aria-labelledby="shop-title">
  <p class="kicker">${tr('怎么用 ELPIS　/　零基础实战','HOW TO USE ELPIS　/　BEGINNER TUTORIAL')}</p>
  <div class="shop-heading">
    <h2 id="shop-title">${tr('用 Codex 做个五金店 AI 店员','Build a hardware store assistant with Codex')}</h2>
    <a href="${root}stock-demo.html">${icon('play')}${tr('先看 45 秒库存演示','Watch the 45s stock demo')}</a>
  </div>
  <p>${tr('在电脑上登录 Codex，打开新建的空文件夹。前 6 步用同一个对话，逐步复制、粘贴、发送，核对结果后再继续。','Sign in to Codex on your computer and open a new empty folder. Use the same chat for steps 1–6. Copy, paste and send one message at a time. Check each result before continuing.')}<br>${tr('做到第 2 步就能在网页上问库存。首次安装需要联网。店员用模拟模型，无需另配密钥，请只用假数据。','You can ask about stock by step 2. Setup needs internet access. Use sample data only. The clerk uses a mock model and needs no extra API key.')}</p>
  <div class="shop-body">
    <nav class="shop-steps" aria-label="${tr('店员开发步骤','Shop tutorial steps')}">
      ${steps.map(({label},i) => `<a href="#how-to-${i+1}"><span>${number(i)}</span>${label}</a>`).join('\n      ')}
    </nav>
    <div>
    ${steps.map(({label,title,before,prompt,brief,check,help,later,doc,topic},i) => `<article id="how-to-${i+1}" tabindex="-1">
      <h3>${title}</h3>${before ? `
      <p class="shop-before">${before}</p>` : ''}
      <div class="shop-message">
        <p class="shop-prompt">${escape(prompt)}</p>
        <details class="shop-brief"><summary>${tr('随需求一起复制的技术说明','Technical notes included when copying')}</summary><p>${escape(brief)}</p></details>
        <button type="button" data-clip hidden aria-label="${tr('复制给 Codex','Copy for Codex')} · ${label}">${icon('copy')}${tr('复制给 Codex','Copy for Codex')}</button>
        <span role="status"></span>
      </div>
      <div class="shop-check"><strong>${tr('你来检查','Check the result')}</strong><p>${escape(check)}</p></div>
      <details class="shop-help"><summary>${i === steps.length-1 ? tr('不知道怎么回答？','Unsure how to answer?') : tr('卡住了？这样问 Codex','Stuck? Ask Codex')}</summary>
        <p>${escape(help)}</p>
        <button type="button" data-clip hidden>${i === steps.length-1 ? tr('复制示例回答','Copy sample reply') : tr('复制求助','Copy for help')}</button><span role="status"></span>
        <a href="${guide}#${doc}.md">${topic} ↗</a>
      </details>${later ? `
      <details><summary>${tr('以后获准部署，怎么说？','What can I ask after approval?')}</summary><p>${escape(later)}</p></details>` : ''}
      <div class="shop-actions">${i ? `
        <a href="#how-to-${i}">← ${tr('上一步','Back')}</a>` : ''}
        ${i+1 < steps.length ? `<a class="shop-next" href="#how-to-${i+2}">${tr('下一步','Next')} · ${steps[i+1].label} →</a>` : `<a class="shop-next" href="#how-to">${tr('从头再看','Start over')} ↺</a>`}
      </div>
    </article>`).join('\n    ')}
    </div>
  </div>
</section>`;
}
