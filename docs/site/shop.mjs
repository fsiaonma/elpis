// Each prompt continues the same shop. The starter covers only the offline exercise.
function lessons(tr) {
  return [
    {
      label: tr('查库存', 'Set up'),
      title: tr(
        '从空文件夹跑通第一次库存查询',
        'Run your first stock check in an empty folder'),
      before: tr(
        '新建空文件夹 hardware-demo。在 Codex 打开它，新建对话，粘贴并发送下面的消息。',
        'Create an empty folder named hardware-demo. Open it in Codex, start a chat and paste the message below.'),
      prompt: tr(
        '我经营一家五金店，想做个查库存的 AI 店员。先用 Elpis 自带的练习数据，让北仓店员和访客各查一次 A1。请告诉我他们分别看到了什么，实际读了几次库存。',
        'I run a hardware store. Start with the Elpis sample data. Check A1 as North staff and as a guest. Tell me what each person saw and how many reads occurred.'),
      brief: tr(
        '核对空目录、Node.js 22.12+ 和 npm 9+。缺少工具先教我安装。仅在此目录执行 npm init -y，npm install --save-exact @fsiaonma/elpis@3.1.0 --ignore-scripts。运行 node node_modules/@fsiaonma/elpis/starter/start.cjs agent shop 预览，核对后加 --write 生成。进入 shop 读 AGENTS.md 和脚本，npm install --ignore-scripts 后运行 npm test。只用本机模拟数据和模型。核对 check.js 和 agent.js 的实际断言，解释示例中的故意失败。用本地 ./node_modules/.bin/elpis capability snapshot 查看候选，核实与源码一致后仅首次保存为 elpis.impact.json，执行 capability snapshot --check。通过后用 npm run delivery -- --record 保存本次合成检查的摘要，给我 runId、结果和 shop 的位置。遇到已有项目先停下，勿覆盖。',
        'Check the empty folder, Node.js 22.12+ and npm 9+. Help with missing tools. Run npm init -y then npm install --save-exact @fsiaonma/elpis@3.1.0 --ignore-scripts here. Preview node node_modules/@fsiaonma/elpis/starter/start.cjs agent shop then review and repeat with --write. In shop review AGENTS.md and scripts, run npm install --ignore-scripts then npm test. Use local mock data and models. Read the actual assertions in check.js and agent.js and explain the deliberate failure. Review the local ./node_modules/.bin/elpis capability snapshot against the code. Save only the reviewed first snapshot as elpis.impact.json and run capability snapshot --check. If it matches, save this synthetic check with npm run delivery -- --record and share the runId, result and shop path. Stop if a project already exists.'),
      check: tr(
        '北仓店员查到 7 把，读取 1 次。访客被拒绝，读取 0 次。确认最后的测试通过，复制并留好这次的 runId（运行编号），第 4 步要用。此时还没有网页。',
        'Staff see 7 after 1 read. The guest is denied with 0 reads. Check the final pass and save the runId for step 4. There is no web page yet.'),
      help: tr(
        '请保留现有 shop。安装警告和测试失败分开解释。先看最后有没有 stock.read answer-mismatch -> passed (fixed)。如果缺少运行编号，请检查快照和保存摘要这两步。别通过修改预期来让测试通过。',
        'Keep my shop. Separate install warnings from failed checks. Look for stock.read answer-mismatch -> passed (fixed). If a run ID is missing, check the snapshot and recording steps. Do not change expectations to pass.'),
      doc: 'guide/codex-3.1', topic: tr('查看安装步骤', 'Setup instructions'),
    },
    {
      label: tr('做查询页', 'Build a page'),
      title: tr('在浏览器里问店员', 'Ask the clerk in your browser'),
      prompt: tr(
        'A1 是羊角锤。帮我做个网页，让我能问“A1 还有几把？”。按查到的数量回答，没找到就说查不到。只在我的电脑上运行，给我能点开的地址和停止方法。',
        'A1 is a claw hammer. Build a page where I can ask “How many A1 hammers are left?” Use the actual quantity and say when an item is unknown. Run only on my computer. Give me a link and a way to stop it.'),
      brief: tr(
        '在 shop 加输入框、提问按钮和回答。服务端复用 src/stock.js 的 stock.invoke，拒绝和缺货要分开处理。保留原测试。用本机模拟模型提取货号，服务端以北仓测试身份调用 stock.read。测 A1 和 A2，不写死数量。单独启动网页并保持运行，在浏览器验证链接。以后每步在项目里记下进度，改完页面给我最新地址。',
        'Add a question box, Ask button and reply in shop. Reuse stock.invoke in src/stock.js on the server. Distinguish denial from unknown items. Keep original tests. Extract the SKU with a local mock model. Call stock.read on the server as a north warehouse test user. Test A1 and A2 without hardcoding counts. Start a separate web server, keep it running and test the link. Record progress in the project at each step and share an updated link after changes.'),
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
        '在 shop 先写拒绝测试，再做服务端会话鉴权。复用 stock.invoke 的权限和返回字段限制，进价不能传到浏览器或模型。以访客绕过页面直接请求接口，报告是否拒绝和实际读取次数。提醒我这些按钮只供本机练习。',
        'Write denial tests first. Check sessions on the shop server. Reuse stock.invoke for access and field filtering. Never send costs to the browser or model. Call the API directly as a guest and report the decision and actual read count. Label these accounts as local practice only.'),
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
      title: tr(
        '查到了 7 把，为什么只回答“已完成”？',
        'The lookup found 7. Why did the clerk just say “Done”?'),
      before: tr('如果 Codex 找不到编号，就把第 1 步保存的 runId 发给它。','If Codex cannot find the ID, paste the runId you kept in step 1.'),
      prompt: tr(
        '先按第 1 步保存的编号查回那次记录。再单独跑一次答错和修好的示例，帮我分清是库存查错了，还是店员说错了。不要改坏我的网页。',
        'Look up the saved run from step 1. Separately replay the sample with the bad and fixed replies. Was the lookup wrong, or just the answer? Keep my working page intact.'),
      brief: tr(
        '先在 shop 用 npm run delivery:inspect -- <实际编号> 查原合成摘要，报告 history、reads、writes。查不到就说明，不得用新运行冒充。另跑 npm test，核对 agent.js 里的 Trace、Observe 和 Eval。示例退出会清理临时 Trace，如需查看两次运行，可在临时副本清理前输出各自的 runId、A1 返回值、实际回答和判定。区分实测与源码推断。',
        'In shop run npm run delivery:inspect -- <actual ID> on the saved synthetic summary. Report history, reads and writes. Never replace a missing record with a new run. Separately run npm test and review Trace, Observe and Eval in agent.js. The demo cleans up temporary traces. If needed, instrument a temporary copy before cleanup to show each runId, returned A1 quantity, reply and verdict. Separate observations from inferences.'),
      check: tr(
        '原记录应显示 history 为 true、读取 1 次、写入 0 次。另看示例的两次结果。两次都查到 7，第一次只答“已完成”，第二次答“A1 库存 7”。错在回答。',
        'Expect history true, 1 read and 0 writes for the saved run. In the separate replay, both lookups found 7. The first reply only said “Done” and the second included 7. The reply was wrong.'),
      help: tr(
        '请保留能用的网页，只重跑 shop 里的离线示例。把两次新运行的编号、查到的数量、实际回答和判断结果列成表，别当成顾客记录。',
        'Keep my working page intact. Rerun only the offline example in shop. List each new run ID, quantity, answer and verdict. Label these as examples, not customer history.'),
      doc: 'guide/observe', topic: tr('查看运行记录', 'Inspect a run'),
    },
    {
      label: tr('手册和偏好', 'Manual & memory'),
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
      before: tr('试算可以跳过。这一步还会在 shop 里准备供下个对话使用的四个 Codex 技能，只安装到这个练习项目。','You may skip the calculation. This step also sets up four Codex skills for the next chat, inside the shop project only.'),
      prompt: tr(
        '顾客想买 10 把 A1。我想在隔离环境试算缺几把，不改库存，不下单。先试访客被拒绝，再问我是否同意试算一次。我也可以跳过。',
        'A customer needs 10 A1 hammers. Check the shortage in isolation without changing stock or ordering. Test guest denial first, then ask if I approve one calculation. Let me skip it.'),
      brief: tr(
        '在 shop 服务端用 Elpis 的 createSandbox 登记固定计算，按权限取数。测试访客问“试算 10 把 A1”。仅经我单独同意，用本机 Docker 已审核镜像离线运行一次，给出回执、清理状态和前后库存。否则标未执行，禁止宿主代跑。无论是否跳过，都在 sdd 记录交接进度、启动方法和未测项，告诉我 shop 文件夹在哪。在 shop 审查 node_modules/@fsiaonma/elpis/starter/skills.cjs，先用 node 运行预览，核对后加 --write 安装项目级 Codex Skill。不要覆盖已有修改。',
        'In shop, register a fixed server calculation with Elpis createSandbox and authorize inputs. Test “Check 10 A1” as a guest. Only with separate approval run once offline in an approved local Docker image. Report receipt, cleanup and stock before and after. Otherwise mark unrun. No host fallback. Even if skipped, save handoff notes in sdd with progress, startup and pending checks. Tell me where shop is. In shop, review node_modules/@fsiaonma/elpis/starter/skills.cjs and preview it with node. Review destinations and rerun with --write for project Codex skills. Preserve local edits.'),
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
      before: tr('在 Codex 打开 shop 文件夹，新建对话，不粘贴旧聊天记录。输入 $elpis- 查看项目技能，选 elpis-dev 后发下面的消息。若看不到，直接发消息也可以。第 7 到 9 步都在这里做。','Open the existing shop folder in Codex. Start a fresh chat for steps 7–9. Type $elpis- and choose elpis-dev if available. Send the message below without pasting the old conversation.'),
      prompt: tr(
        '请接手这家五金店。我要再开一家南店，A1 有 3 把。给南店单独的账号，两家店只能各查各的。先告诉我会影响哪些功能，做完后把进度和待办记下来。',
        'Take over my shop project. Add a south branch with 3 A1 hammers and its own account. Each store may see only its own stock. Explain what this affects, then make the change and record progress and open work.'),
      brief: tr(
        '在已有 shop 里读 AGENTS.md、sdd/README.md 和交接记录。如未加载 elpis-dev，可阅读本项目经审核的 .agents/skills/elpis-dev/SKILL.md。用本地 elpis delivery stock.read --plan 查影响。列出候选调用方、未覆盖的网页入口、验收缺口和必须重跑的旧测试。保留北仓限制和原拒绝测试，仅给南店店员本店权限。先测互查被拒，再实现、复测、更新业务声明和任务。启动本机页面给我链接。只用模拟数据和模型。',
        'In shop read AGENTS.md, sdd/README.md and handoff notes. If elpis-dev is unavailable, consult the reviewed project .agents/skills/elpis-dev/SKILL.md if present. Run local elpis delivery stock.read --plan. Report candidate callers, any uncovered web entry, evidence gaps and prior tests to rerun. Preserve north limits and denial tests. Grant south access only to its own staff. Test both denials first, implement, retest and update the manifest and tasks. Start the local page and send the link. Use sample data and local mocks.'),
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

// The preview is a fixed teaching example. Switching roles never performs a query.
function preview(tr) {
  const states = [
    [tr('北仓店员','North staff'), tr('北仓还有 7 把。','7 left in the north warehouse.'), tr('读取库存 1 次','1 stock read'), tr('回答正确','Correct')],
    [tr('访客','Guest'), tr('你没有查询库存的权限。','You do not have access.'), tr('读取库存 0 次','0 stock reads'), tr('读取前拒绝','Blocked before lookup')],
    [tr('错误示例','Bad reply'), tr('已完成。','Done.'), tr('查到 7 把，未报数量','Found 7, omitted quantity'), tr('回答不符','Mismatch')],
  ];
  return `<fieldset class="clerk">
    <legend>${tr('切换查询示例','Select a stock example')}</legend>
    <div class="clerk-head"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 10v11h18V10M2 10l2-7h16l2 7c0 3-5 3-5 0 0 3-5 3-5 0 0 3-5 3-5 0 0 3-5 3-5 0ZM9 21v-6h6v6"/></svg>${tr('五金店 · 库存查询','Hardware store · Stock')}<small>${tr('模拟预览','Mock preview')}</small></div>
    ${states.map(([label],i)=>`<input type="radio" name="case" id="case-${i}"${i?'':' checked'}><label for="case-${i}">${label}</label>`).join('')}
    <div class="clerk-chat" aria-live="polite">
      <p>${tr('A1 羊角锤还有几把？','How many A1 hammers are left?')}</p>
      ${states.map(([,reply,reads,verdict],i)=>`<div class="answer-${i}">
        <p><b>AI</b>${reply}</p>
        <div><span>${reads}</span><strong>${verdict}</strong></div>
      </div>`).join('')}
    </div>
  </fieldset>`;
}

function evidence(tr) {
  const chat = tr('看 Codex 回复','In Codex');
  const app = tr('打开本机网页','In your local app');
  const both = tr('试网页，再看 Codex 回复','In your app and Codex');
  return [
    [chat, tr('模板带了什么？','What came with the starter?'),
      tr('打开 shop/src/stock.js 看库存规则，打开 shop/check.js 看测试。Elpis 的模板已经把查库存、检查权限和隐藏进价写在一起。Codex 帮你安装并跑了一遍。','Look at shop/src/stock.js for the rules and shop/check.js for tests. The Elpis starter already defines access, stock lookup and which fields are visible. Codex installs and runs it.')],
    [app, tr('这次新增了什么？','What did Codex build?'),
      tr('网页和识别货号的代码由 Codex 新写。让它指出网页接口和店员工具分别在哪一行调用同一个 stock.read。如果你改了一次库存，两边都应该跟着变。','Codex adds the page and SKU parser. Ask it to point to the lines where the web endpoint and the clerk tool both use stock.read. Two separate stock lists would miss this benefit.')],
    [both, tr('拒绝之前读过库存吗？','Did the guest read any data?'),
      tr('网页显示“无权查看”还不够。看服务端测试里的读取次数。Elpis 先执行你定义的授权规则，获准才取数。谁是店员，仍由应用确认。','A denial on screen alone proves little. Look at the server read counter. Elpis checks the access rule before fetching data. Your app must establish who the user is.')],
    [chat, tr('凭什么判定回答错了？','How can we tell the reply was wrong?'),
      tr('Trace 记录工具返回值，Eval 按预先写好的答案检查回复。示例退出时会清理临时记录。第 1 步另存在 .elpis/inspection 的摘要只用于核对那次执行，不能还原完整对话。','Trace captures the tool result and Eval checks the reply against a prior expectation. The sample clears temporary traces on exit. The summary in .elpis/inspection verifies that saved run but cannot reconstruct a conversation.')],
    [app, tr('手册与偏好分开查','Two different sources'),
      tr('RAG 从手册找出处，Memory 按顾客保留偏好。让 Codex 指出两处实际调用，再换人验证。如何取得同意、何时删除，由店主决定。','RAG retrieves manual passages. Memory stores customer preferences. Ask Codex to show both calls and test a different customer. You decide consent and retention.')],
    [chat, tr('试算执行了吗？','Did the sandbox run?'),
      tr('Elpis Sandbox 可以先拦截无权操作。只有实际运行的回执才能证明试算执行过。手算得出 3 把，无法证明沙箱运行成功。','Elpis Sandbox can reject unauthorized work first. Check for a receipt from an actual run. Knowing the shortage is three does not verify execution.')],
    [both, tr('新对话从哪里知道旧规矩？','How did a fresh chat recover the rules?'),
      tr('看它能否从 sdd/001-stock-read/spec.md 找回“拒绝时零读取”，并用 Elpis 的检查计划定位调用方。计划里的 not-run 表示尚未执行。再核对它实际跑过的旧测试。','Ask which file supplied the zero-read rule. Compare the callers Elpis found with the tests Codex actually ran. A plan marked not-run is still untested.')],
    [both, tr('打包后还能复验吗？','Do the checks still work after packaging?'),
      tr('打包脚本由 Codex 补齐。用同一份库存和越权测试检查新版本，再手动试页面。原模板的检查只覆盖原来的样例。','Codex supplies the build script. Rerun the stock and access tests against this build, then try the page yourself. The original checks only cover the starter.')],
    [chat, tr('这次练习到哪里为止？','Where does the exercise end?'),
      tr('你得到一套本机应用和一份试用清单。没有购买服务器、接入真实模型或发布。上线前仍需真实登录、备份和回退演练。','You have a local app and a pilot checklist. No server purchase, live model or deployment is included. Real sign-in, backups and a rollback exercise remain open.')],
  ];
}

function comparison(tr, icon) {
  const prompt = tr('帮我做一个只在本机运行的五金店查库存网页。北仓的 A1 羊角锤有 7 把，A2 不存在。店员可查本仓，访客不能查，任何人都看不到进价。只用模拟数据和模拟模型。请验证直接请求接口时，访客读取库存 0 次。给我网址、测试结果和停止方法。','Build a local stock lookup page for a hardware store. North has 7 A1 claw hammers. A2 is unknown. Staff can check only their own store. Guests cannot check stock. Keep costs private. Use mock data and a mock model. Verify zero reads for direct guest API calls. Give me a URL, test results and stop instructions.');
  const change = tr('请接手这个项目。新增南店，A1 有 3 把。各店只能查自己的库存。少于 5 把时提醒补货。先找出要保留的旧规则，改完后给我复测结果。','Take over this project. Add a south branch with 3 A1 hammers. Each store can only see its own inventory. Show a restock reminder below 5. Identify existing rules first and show retest results afterward.');
  return `<details id="compare" data-compare>
    <summary>${tr('只用 Codex 也能做，怎么比较？','Could Codex do this alone? Try both.')}</summary>
    <p>${tr('可以。直接用 Codex 也能写权限检查、日志和测试。Elpis 给你现成的库存样例、按编号查询记录的工具，以及换人接手时查影响范围的命令。先在这三个地方核对它到底省了什么。','Yes. Codex can implement access checks, logs and tests too. Elpis supplies an inventory example, lookup by run ID and a command for checking affected code. Inspect each in this project.')}</p>
    <nav aria-label="${tr('三个对照点','Three checkpoints')}">
      <a href="#how-to-3">${tr('03　证明访客没读库存','03　Verify zero reads')}</a>
      <a href="#how-to-4">${tr('04　按编号查原记录','04　Look up a run')}</a>
      <a href="#how-to-7">${tr('07　换对话找旧规则','07　Recover rules in a fresh chat')}</a>
    </nav>
    <p>${tr('想单独做一次对照，另开两个空文件夹和两个新对话。用同一个模型和相同权限，各发一次下面的需求。A 让 Codex 自选方案、不用 Elpis。B 只多指定使用 @fsiaonma/elpis@3.1.0 的 Agent 模板。把安装和维护规则的时间都算进去。','To try a separate comparison, use two empty folders and fresh chats with the same model and permissions. Send the same brief twice. For A let Codex choose the approach without Elpis. For B specify the @fsiaonma/elpis@3.1.0 agent starter. Include setup and maintenance time.')}</p>
    ${[prompt,change].map((body,i)=>`<div><strong>${i ? tr('第二轮 · 各换一个新对话，不复述旧规则','Round 2 · Use fresh chats without repeating old rules') : tr('第一轮 · 从零开始','Round 1 · Start from scratch')}</strong>
      <p>${body}</p><button type="button" data-clip hidden>${icon('copy')}${i ? tr('复制改动','Copy change') : tr('复制需求','Copy brief')}</button><span role="status"></span></div>`).join('')}
    <p>${tr('两边都亲手试一遍。南店 3 把应提醒，北仓 7 把不提醒，跨店和访客查询都应拒绝且零读取。记录两边总用时、你补充了几次说明、漏掉了哪条规则。两边都通过时，看哪边更省事。结果相同也值得记下来。','Check both. Only South should show a reminder. Cross-store and guest queries must be denied with zero reads. Record total time, clarifications and missed rules for each. If both pass, compare effort. A tie is a valid result.')}</p>
    <a href="#how-to-1">${tr('回到第一步','Back to step one')} →</a>
  </details>`;
}

export function shop({tr, guide, root}, icon) {
  const steps = lessons(tr);
  const notes = evidence(tr);
  const number = i => String(i + 1).padStart(2, '0');
  return `<main class="wrap shop" id="how-to">
  <div class="shop-hero">
    <div>
      <p class="kicker">ELPIS 3.1　/　${tr('项目实战','HANDS-ON TUTORIAL')}</p>
      <h1>${tr('做一个五金店 <em>AI 店员</em>','Build a <em>hardware store assistant</em>')}</h1>
      <p class="shop-story">${tr('你经营一家五金店。顾客打来电话，问 A1 羊角锤还有几把。你想让店员随时查到数量，又担心访客看到库存、进价被泄露。','You run a hardware store. A customer calls about A1 claw hammers. Your staff need a quick count, guests must be kept out and purchase costs must stay private.')}</p>
      <p class="shop-story">${tr('你当店主，Codex 写代码。第 2 步就能打开查询页。接下来用 Elpis 查明店员为什么答错，再换个对话开分店。','You own the shop. Codex writes the code. Start with the Elpis stock template, build a local page, diagnose a wrong answer and open a second branch.')}</p>
      <div class="shop-cta"><a href="#how-to-1">${tr('从第一步开始','Start the tutorial')} ${icon('arrow')}</a>
        <a data-resume hidden>${tr('继续第 <span></span> 步','Resume step <span></span>')}</a>
        <a href="#compare">${tr('和直接用 Codex 有何区别？','Compare with Codex alone')}</a></div>
    </div>
    ${preview(tr)}
  </div>
  <div class="shop-body">
    <aside>
      <nav class="shop-steps" aria-label="${tr('店员开发步骤','Shop tutorial steps')}">
        ${steps.map(({label},i) => `<a href="#how-to-${i+1}"><span>${number(i)}</span>${label}</a>`).join('\n        ')}
      </nav>
      <a class="shop-demo" href="${root}stock-demo.html">${icon('play')}${tr('看 45 秒库存演示','Watch the 45s stock demo')}</a>
    </aside>
    <div>
    ${steps.map(({label,title,before,prompt,brief,check,help,later,doc,topic},i) => `<article id="how-to-${i+1}" tabindex="-1">
      <div class="shop-phase"><strong>${number(i)} / 09</strong>${i<4?tr('做出可用的查询页','Build and check the app'):i<6?tr('扩展店员能力','Extend the clerk'):tr('接手与交付','Handoff and delivery')}</div>
      <h2>${title}</h2>${before ? `
      <p class="shop-before">${before}</p>` : ''}${i===0?`
      <p class="shop-setup">${tr('首次安装需要联网，只用假数据和模拟店员，无需另配模型密钥。前 6 步用同一个对话，每次只发一步。授权前先核对安装位置。','Setup needs internet access. Use mock data and a simulated clerk. No extra model key is needed. Use the same chat for steps 1–6. Send one message at a time and review installation prompts.')}</p>`:''}
      <div class="shop-message">
        <p class="shop-prompt">${escape(prompt)}</p>
        <details class="shop-brief"><summary>${tr('随消息一起复制的技术说明','Technical notes included when copying')}</summary><p>${escape(brief)}</p></details>
        <button type="button" data-clip hidden aria-label="${tr('复制给 Codex','Copy for Codex')} · ${label}">${icon('copy')}${tr('复制给 Codex','Copy for Codex')}</button>
        <span role="status"></span>
      </div>
      <div class="shop-check"><strong>${icon('tick')}${tr('你来检查','Your check')}<span class="shop-where">${notes[i][0]}</span></strong><p>${escape(check)}</p></div>
      <div class="shop-evidence"><strong>${notes[i][1]}</strong><p>${notes[i][2]}</p></div>
      <details class="shop-help"><summary>${i === steps.length-1 ? tr('不知道怎么回答？','Unsure how to answer?') : tr('卡住了？这样问 Codex','Stuck? Ask Codex')}</summary>
        <p>${escape(help)}</p>
        <button type="button" data-clip hidden>${i === steps.length-1 ? tr('复制示例回答','Copy sample reply') : tr('复制求助','Copy for help')}</button><span role="status"></span>
        <a href="${guide}#${doc}.md">${topic} ↗</a>
      </details>${later ? `
      <details><summary>${tr('以后获准部署，怎么说？','What can I ask after approval?')}</summary><p>${escape(later)}</p></details>` : ''}
      <div class="shop-actions">${i ? `
        <a href="#how-to-${i}">← ${tr('上一步','Back')}</a>` : ''}
        ${i+1 < steps.length ? `<a class="shop-next" href="#how-to-${i+2}">${tr('下一步','Next')} · ${steps[i+1].label} →</a>` : `<a class="shop-next" href="#compare">${tr('试试同一需求的两种做法','Compare both approaches')} →</a>`}
      </div>
    </article>`).join('\n    ')}
    </div>
  </div>
  ${comparison(tr,icon)}
</main>`;
}
