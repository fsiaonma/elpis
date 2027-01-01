// Each pair targets the same outcome. A copy button copies only the visible prompt.
export function cases(t) {
  return {
    1: {
      label:t('打开查货台','Open the counter'),
      title:t('北店来了电话，A1 还有几把？','A caller wants A1. How many are left?'),
      action:t('解压，用 Codex 打开 shop，发蓝框这一句。','Unzip, open shop in Codex and send the sentence in blue.'),
      plain:t('帮北店做个查货网页，店员查 A1 有 7 把羊角锤，A2 查不到。给我网址。','Build a local stock page for North staff. A1 has 7 hammers, A2 is missing. Give me the link.'),
      elpis:t('帮我启动查货台，给我网址。','Start the stock desk and give me the link.'),
      help:t('帮我看看查货台为什么没启动。','Find out why the stock desk did not start.'),
      commands:t('Codex 读取 shop 里的 AGENTS.md 和 README，核对 @fsiaonma/elpis@3.1.0 和脚本。首次安装用 npm ci --ignore-scripts，后台启动用 npm run open，关闭用 npm run close。','Codex reads AGENTS.md and README in shop, checks @fsiaonma/elpis@3.1.0 and the scripts, installs with npm ci --ignore-scripts, then runs npm run open. Use npm run close to shut down.'),
      difference:t('直接聊要从零做网页。练习包已带网页和测试，Elpis 负责检查店员有没有查货权限。','Codex alone builds the page. The lab supplies a page and tests. Elpis checks whether the clerk may read stock.'),
      check:t('打开返回的网址，选北店小林，点「切换身份」。查 A1 应有 7 把，查 A2 应显示「查不到」。','Follow the link, select 北店小林 (Lin) and click 切换身份. Look up A1 for 7 hammers, then A2 for 查不到 (not found).'),
      notes:t('需要 Node 22.13+、npm、支持 -addext 的 OpenSSL、空闲端口 3177 和 3178，首次安装需要联网。若环境不允许后台运行，可在 shop 内用 npm start 保持前台运行。第 7 步才用到本机 Docker。','Use Node 22.13+, npm, OpenSSL with -addext, free ports 3177 and 3178, and network access for installation. If background jobs are unavailable, keep npm start running in shop. Local Docker is needed from step 7.'),
    },
    2:{
      label:t('补上差额','Calculate shortages'),
      title:t('顾客要 10 把，还差 3 把','A request for 10 leaves a shortage of 3'),
      action:t('继续在 shop 里做。顾客问买 10 把够不够，店员只想试算，不扣库存。','Stay in shop. The customer wants 10 hammers. Check the shortfall without reserving stock.'),
      plain:t('输购买数量，告诉我还差几把，不扣库存。','Show the shortfall for a given quantity without changing stock.'),
      elpis:t('买 10 把还差几把？把差额显示出来。','Show how many more we need if a customer wants 10.'),
      help:t('帮我查查为什么差额算错了。','Find out why the shortfall is wrong.'),
      commands:t('在 shop 跑 npm test，确认差额测试失败。读 src/order.js 和 ops/lesson.js，再用 npm run lesson -- quantity 补上减法。展示改动，跑 npm test 和 npm run quantity。','Run npm test in shop and confirm the shortage test fails. Read src/order.js and ops/lesson.js. Apply npm run lesson -- quantity. Show the diff and run npm test and npm run quantity.'),
      difference:t('这步用普通代码就够了。练习包多了一条页面测试，能抓住「后台查到 7，网页却写成 99」的错误。','Plain code is enough. The lab adds a page test that catches “the server found 7 but the page showed 99.”'),
      check:t('小林查 A1，买 10 还差 3，改成 6 显示够卖。再查仍有 7。','As Lin buy 10 for a shortage of 3, then 6 for 够卖. Query again for 7.'),
      notes:t('只核对 src/order.js 的 Math.max(0, wanted - available)，保留测试预期。若已经改好，直接复测。','Check Math.max(0, wanted - available) in src/order.js. Keep expected values independent. Retest if already edited.')
    },
    3:{
      label:t('挡住访客','Block guests'),
      title:t('顾客能绕过按钮看到库存吗？','Can a guest query the backend directly?'),
      action:t('让访客直接请求后台，带上假的店员参数。看库存有没有被读过。','Send a direct guest request with a fake clerk field and check whether it read any stock.'),
      plain:t('禁止访客查库存，对店员隐藏进价。测一下换人和删除偏好。','Block guests, hide cost prices and test that staff preferences stay private and can be deleted.'),
      elpis:t('试试访客能不能查货，店员能不能看进价。','Check whether guests can see stock or staff can see cost prices.'),
      help:t('访客被拒前，后台读过库存吗？','Did the server read stock before denying the guest?'),
      commands:t('跑 npm run roles，核对 ops/desk.js 如何取得身份、src/stock.js 如何授权和过滤进价。展示访客和店员的读取次数，复验换人和删除。','Run npm run roles. Trace session identity in ops/desk.js and authorization and projection in src/stock.js. Show read counts for guest and staff. Verify switch-back and deletion.'),
      difference:t('直接聊也能写权限检查。Elpis 让网页和助手共用一套规则，访客被拒后连库存都不会读取。','Codex can write permission checks. Elpis lets the page and assistant share one rule that denies guests before reading stock.'),
      check:t('访客被拒，读取 0 次。小林查到 7 把，看不到进价。还可以让小林记住短柄，换小吴看不到，换回小林仍在，删除后消失。','Guests are denied with 0 reads. Lin sees 7 and no cost. You can also save Lin’s preference, switch to Wu, confirm it is hidden, switch back to Lin and delete it.'),
      notes:t('核对 session 取自入口 cookie。不要从查询参数获取身份。只用虚构账号。偏好按人保存，手册和偏好不需要 RAG 或 Memory。','Use the desk session cookie and mock accounts only. Ignore identity in query parameters. This tiny manual and per-user preference need no RAG or Memory.')
    },
    agent:{
      label:t('让助手查货','Ask the assistant'),
      title:t('同一份库存，按钮和助手都能查','Use the same lookup for the button and assistant'),
      action:t('在查货台点“问助手查 A1”，再试“尝试改库存”。这里用固定模型，不需要模型密钥。','Try the ask and change buttons. The model is simulated. No model key is needed.'),
      plain:t('做个只能查货的助手，试试让它改库存，并记录它做了什么。','Build a read-only stock assistant. Try changing stock and log what it does.'),
      elpis:t('试试助手能不能查货，能不能改库存。','Check whether the assistant can look up stock and whether it can change it.'),
      help:t('给我看刚才助手实际做了什么。','Show what the assistant actually did.'),
      commands:t('跑 npm run agent。核对 read-stock 与按钮是否共用 stock.invoke。按网页查询编号列出模型规划和工具取数，确认 Guardrail 拦截修改。','Run npm run agent. Check that read-stock and the button use stock.invoke. Inspect planning and tool use by runId. Verify Guardrail blocks changes.'),
      difference:t('只接两种请求，用条件判断更简单。Elpis 还会记下助手每次调用了什么，以及在哪一步被拦下。','Two fixed requests are simpler with an if statement. Elpis also records what the assistant called and exactly where it was blocked.'),
      check:t('查货返回 7 和一个编号。改库存被拒，读取 0 次。','Expect 7 and a run ID. An edit attempt is blocked with 0 reads.'),
      notes:t('用 npm run trace -- 后接我页面上的真实编号。找不到就报告缺失，不重跑冒充。无编号的普通查货按钮只走库存服务。','Run npm run trace -- followed by the actual page ID. Report missing evidence without rerunning. The plain stock button does not start an Agent.')
    },
    7:{
      label:t('换对话加南店','Add South'),
      title:t('换一个 Codex 对话，给南店加 3 把','Open a new chat and add 3 at South'),
      action:t('用 Codex 在同一个 shop 里新开对话，直接说下面这句话。看看它能不能接着做。','Start a fresh Codex chat in the same shop folder. Try continuing without the previous conversation.'),
      plain:t('先找要改的地方，再加南店，A1 有 3 把，两家店不能互查。','Find what needs changing. Add South with 3 A1 hammers and keep store data separate.'),
      elpis:t('加一家南店，A1 有 3 把，别让两店互查。','Add South with 3 A1 hammers. Keep each store’s stock private.'),
      help:t('还有哪些地方也在查库存？','Where else does this project read stock?'),
      commands:t('读 README，跑 npm run plan（elpis delivery stock.read --plan），再全局搜 stock.read 和 stock.invoke，对照网页、Agent 和测试。跑 npm run lesson -- stores，再跑 npm run stores。','Read README. Run npm run plan (elpis delivery stock.read --plan), then search stock.read and stock.invoke across the page, Agent and tests. Run npm run lesson -- stores then npm run stores.'),
      difference:t('直接聊靠搜索代码找入口。Elpis 先列出调用库存的文件，Codex 仍要检查网页、助手和测试有没有遗漏。','Codex can search the code. Elpis lists files that call stock lookup. Codex still needs to check the page, assistant and tests for gaps.'),
      check:t('北店 7、南店 3，买 10 分别差 3 和 7。跨店请求都应 403。','North has 7 and South 3. Ordering 10 leaves gaps of 3 and 7. Cross-store requests get 403.'),
      notes:t('核对 src/stores.js 只新增 south。检查 src/web.js、src/stock.skill.js 和 test.cjs。列出计划之外的路径，别把候选当成已经跑过的测试。','Check south in src/stores.js, src/web.js, src/stock.skill.js and test.cjs. List omitted callers. A candidate is not an executed test.')
    },
    8:{
      label:t('查回交付记录','Read a receipt'),
      title:t('这次检查，明天还能查到吗？','Can you reopen the original check tomorrow?'),
      action:t('这里保存一次交付测试。它和店员点击助手得到的网页编号分开存放。','Save a delivery check. Its ID belongs to a separate record from a clerk’s request.'),
      plain:t('给这次测试留个编号，再按编号读回结果，别重跑。','Save the test results under an ID and retrieve them without running the test again.'),
      elpis:t('保存这次查货测试，再把原记录找给我。','Save this stock test and show me the original receipt.'),
      help:t('查不到原记录就告诉我缺了什么。','If the receipt is missing, tell me what is missing.'),
      commands:t('跑 npm test 和 npm run snapshot，核对三个引用和本次改动，确认后跑 npm run snapshot -- --reviewed。跑 npm run delivery -- --record，再用 npm run delivery:inspect -- 接原 runId 回读。确认 matched、passed 和 history=true。','Run npm test and npm run snapshot. Review all three callers and changes before npm run snapshot -- --reviewed. Run npm run delivery -- --record and npm run delivery:inspect -- followed by that runId. Check for matched, passed and history=true.'),
      difference:t('直接聊要自己设计记录怎么存、怎么查。Elpis 提供交付检查和编号，换个对话也能查回原来的结果。','Codex alone needs a way to store and retrieve results. Elpis gives the delivery check an ID you can look up from another chat.'),
      check:t('两次编号相同。查回的是原记录，读库存 1 次、写入 0 次。','Both IDs match. The saved check shows one stock read and zero writes.'),
      notes:t('若结果是 incomplete，跑 node_modules/.bin/elpis capability impact stock.read --strict。查动态引用和无法解析的路径，核对实际变更，别关闭严格检查。','For incomplete run node_modules/.bin/elpis capability impact stock.read --strict. Resolve dynamic and missing imports. Review actual changes and keep strict checks on.')
    },
    infra:{
      label:t('检查发布环境','Check the host'),
      title:t('两份服务轮流更新，机器要留多少位置？','How much room does an update need?'),
      action:t('从这一步起，先在电脑上打开 Docker。平时跑两份服务，更新时需要临时多跑一份。','Start Docker on your computer for this part. Two copies normally serve requests. An update briefly needs a third.'),
      plain:t('检查本机能否发布两份服务，更新需要多少空间？先别发。','Check this computer for two copies of the service and room for an update. Do not deploy yet.'),
      elpis:t('检查本机能不能发版，先别发布。','Check if this computer is ready for release. Do not deploy yet.'),
      help:t('还缺什么才能在本机发布？','What is missing for a local release?'),
      commands:t('保持查货台运行，在 shop 跑 npm run preflight。报告引擎版本、镜像 ID、发布方式和估算余量。没有独立 Infra 工具就走默认 Docker。','Keep the desk running. Run npm run preflight inside shop. Report engine, image ID, driver and estimated slots. Use Docker by default without separate Infra.'),
      difference:t('两边都要检查 Docker。练习包有现成的检查脚本，另装 Elpis Infra 才能拿到它的引擎报告。容量示例只用于估算。','Both paths need Docker. The lab has a preflight script. A separate Elpis Infra installation adds an engine report. The capacity example is an estimate.'),
      check:t('Codex 找到了本机 Docker 和基础镜像。两份服务更新时要给第三份留位置。','Codex found the local engine and base image. Leave space for a third copy during updates.'),
      notes:t('如果缺基础镜像，先确认允许下载再运行 docker pull node:22-bookworm。检查本机 Docker 上下文，不使用远程主机。SHOP_INFRA 和 SHOP_DEPLOY 只接已安装且可信的本机入口，不要求 npm 安装这两个工具。','If needed confirm the download and run docker pull node:22-bookworm. Use a local Docker context. Set SHOP_INFRA and SHOP_DEPLOY only to trusted installed entry points. No extra npm packages are needed.'),
      lab:{heading:t('容量示例','Capacity example'),choices:[
        [t('两个位置','2 slots'),t('更新少一个位置','One short for rollout'),'rolloutFits=false'],
        [t('三个位置','3 slots'),t('满足这个样例的预算','Fits this example'),'rolloutFits=true']
      ]}
    },
    deploy:{
      label:t('发布第一版','Deploy v1'),
      title:t('让两份容器接手同一个查货地址','Serve the same desk from two containers'),
      action:t('本步会实际构建并启动容器。只绑定这台电脑。保留原网页和登录，别把服务开放到公网。','Build and start real containers on this computer only. Keep the original browser session. Do not expose this lab to the internet.'),
      plain:t('在本机发布第一版，跑两份服务，保留原网址。','Release version one locally with two copies behind the same address.'),
      elpis:t('在本机发布第一版，跑两份服务。','Release version one on this computer with two copies of the service.'),
      help:t('先保留现场，找找发布失败的原因。','Preserve the logs and find out why the release failed.'),
      commands:t('核对 ops/release.js 与 ops/docker.js 限于本机，再跑 npm run deploy。给我两个实例的版本、查货台地址和部署记录。只处理本练习资源。在 .shop/release-deploy 核对两份摘要。','Review ops/release.js and ops/docker.js for local scope. Run npm run deploy. Report both revisions, desk URL and receipts. Touch only the lab resources. Check both digests in .shop/release-deploy.'),
      difference:t('直接聊要写发布脚本。练习包自带脚本，发布前会重查 Elpis 的交付记录。另装 Deploy 才有独立的发布计划和操作号。','Codex alone writes a release script. The lab script rechecks the Elpis receipt before deployment. The optional Deploy tool adds a plan and operation ID.'),
      check:t('回到原网页，连查两次。应看到 v1，分别由 a 和 b 回答。如果仍显示 dev，说明还没切过去。','Look up A1 twice on the original page. Expect v1, once from a and once from b. If it still says dev, the switch has not happened.'),
      notes:t('若部署中途失败，先保留日志并确认失败原因。在 shop 执行 npm run stop 只清理本课容器后重试。Deploy 的计划文件和状态目录必须分开。','If deployment fails, save logs and diagnose first. Run npm run stop in shop to retire only lesson resources before restarting. Keep Deploy plans separate from its state directory.')
    },
    replicas:{
      label:t('验证同一登录','Check one session'),
      title:t('小林不重新登录，能连查两次吗？','Can Lin use both workers without signing in again?'),
      action:t('小林只登录一次，让两份服务轮流回答。','Let both copies answer in turn after Lin signs in just once.'),
      plain:t('只登录一次，轮流查两份服务，确认不会掉线或串店。','Use one login across both copies. Check for lost sessions and cross-store access.'),
      elpis:t('看两份服务能不能共用一次登录。','Check that one login works across both copies.'),
      help:t('哪一次查货丢了登录？','Which lookup lost the login?'),
      commands:t('跑 npm run replicas，再跑 npm run roles。展示同一店员连续四次的实例、状态码和数量。检查两店的查询和助手入口。','Run npm run replicas then npm run roles. Show worker, status and count for four consecutive calls per login. Check direct and assistant paths at both stores.'),
      difference:t('两边都要让应用保留登录。Elpis 复用查货权限，部署工具只能检查服务是否健康。店员会不会掉线，要单独测。','The app must preserve the login on either path. Elpis reuses the access rules. A healthy service can still lose logins, so test that separately.'),
      check:t('小林连续得到 7，小南连续得到 3，两个实例都出现。跨店仍是 403。入口本身还只有一份。','Lin always gets 7 and Nan always gets 3. Both workers appear. Cross-store access still gets 403. There is only one desk process.'),
      notes:t('核对 .shop/route 和入口上的登录。不要为每个容器另建身份。确认没有重启入口，重启入口后需要重新登录。','Check .shop/route and the desk session. Do not create separate identities per container. A desk restart requires a fresh login.')
    },
    4:{
      label:t('复现身份用错','Reproduce a mix-up'),
      title:t('数字是 7，为什么小林的订单仍有问题？','How can 7 be right while the order is wrong?'),
      action:t('只在标记为“模拟订单”的路径复现。普通查货用小林，模拟订单故意用同一店的小吴。两人都能查 7。','Only the marked training order contains a fault. A normal lookup uses Lin. The training order uses Wu at the same store. Both can see 7.'),
      plain:t('模拟小林下单却用小吴的身份查货，和正常查货各留一份记录。','Simulate Lin’s order reading as Wu. Save that request and a normal lookup for comparison.'),
      elpis:t('复现小林下单却用小吴身份查货的问题。','Reproduce Lin’s order looking up stock as Wu.'),
      help:t('把正常和出错的两笔记录都找出来。','Find the normal lookup and the faulty order.'),
      commands:t('登录北店小林，运行 npm run incident。保留 .shop/incident 中的两个 runId，展示回答和版本，别修改现场。','Run npm run incident as North clerk Lin. Keep both run IDs from .shop/incident. Show answer and revision without changing the running version.'),
      difference:t('直接聊也能写日志。Elpis 给每次助手查询一个编号，练习包另外记录谁读了库存。只看答案分不出两个人。','Codex can add logs. Elpis gives each assistant run an ID. The lab records who read stock. The answer alone cannot tell the two clerks apart.'),
      check:t('两次都回答 A1 库存 7，编号不同。自己点“模拟订单”也会得到独立编号，可用于下一步。','Both say A1 库存 7 with different IDs. Click 模拟订单 yourself for another ID you can inspect.'),
      notes:t('先确认当前是 v1，模拟订单发起人是小林。只在练习数据中复现，不修改真实店员权限。','Confirm v1 and Lin as order owner. Keep this experiment limited to mock users.')
    },
    slow:{
      label:t('查慢在哪','Find a delay'),
      title:t('查货变慢，时间花在哪一步？','Which step slowed down the lookup?'),
      action:t('默认查上一步的模拟订单。想查别的一笔，再把网页上的编号发给 Codex。','Use the simulated order saved in the previous step. Include a page ID only to inspect a different request.'),
      plain:t('找出上笔订单的耗时，再模拟一次变慢，看看慢在哪。','Show the last order’s timings. Simulate a slowdown and find the bottleneck.'),
      elpis:t('查上笔订单的耗时，再模拟一次慢查询。','Time the previous order, then simulate a slow lookup.'),
      help:t('慢在助手思考，还是查库存？','Was it the assistant or the stock lookup that was slow?'),
      commands:t('用 npm run trace -- 加指定编号，默认取 .shop/incident 的 first。只读原记录。再跑 npm run slow，比较 plan 和 read-stock 的耗时。','Use npm run trace -- with the specified ID or first in .shop/incident. Read the original, then run npm run slow separately. Compare plan and read-stock timings.'),
      difference:t('直接聊需要给各环节加计时。Elpis Trace 将助手思考和实际查货分开，能按编号回看。','Codex alone needs timing code. Elpis Trace separates planning from stock lookup and lets you revisit the run by ID.'),
      check:t('先找回上笔订单，再看新编号。多出的约半秒花在助手思考上，查库存依然很快。','First find the earlier order, then inspect the new ID. Planning takes about half a second longer. Stock lookup stays fast.'),
      notes:t('在 shop 而非容器内检查 .shop/trace-编号。不要把 delivery:inspect 的检查编号当网页编号。只保留模拟数据。','Look in shop/.shop on the desk host. Do not substitute a delivery:inspect ID for the page ID. Keep only synthetic data.')
    },
    scope:{
      label:t('认定串号','Check the actor'),
      title:t('谁发起的，谁实际读了库存？','Who ordered and who read the stock?'),
      action:t('取出第 10 步的两条原始记录。订单归属事先确定为小林，不根据答案推断。','Open both records from step 10. The order belongs to Lin by design. The answer does not decide ownership.'),
      plain:t('对照原记录，确认谁发的订单，实际用谁的身份查了库存。','Use the saved records to check who placed the order and who actually read stock.'),
      elpis:t('小林那笔订单，实际是谁查的库存？','Whose identity was used to read stock for Lin’s order?'),
      help:t('两次答案都是 7，凭什么说串号了？','Both answers were 7. What proves the identities got mixed up?'),
      commands:t('运行 npm run audit，沿 runId 找实际 scope。解释为什么两次都在 store-v1，compareCapabilityRuns 仍不能判定修复。','Run npm run audit. Follow runId to the actual scope. Explain why compareCapabilityRuns cannot certify a fix between two store-v1 calls.'),
      difference:t('检查小林和小吴是否一致，普通代码就够。Elpis 还要求两次版本可比较，才会评估修复效果。','A direct identity check suffices here. Elpis additionally requires distinct comparable revisions to evaluate a fix.'),
      check:t('小林下单，小吴查货。两次都在用 v1，可以确认串号，还不能证明修好了。','Lin placed the order and Wu read stock. Both runs used v1. This shows the mix-up, but a fix still needs verification.'),
      notes:t('检查 src/binding.js 和 src/stock.js 的 onRead。记录缺失就报告无法判断，不能改旧数据或手工改版本号。','Check src/binding.js and onRead in src/stock.js. Report missing evidence. Never edit historical rows or their revisions.'),
      lab:{heading:t('三个判定示例','Example verdicts'),choices:[
        [t('修复前','Before'),t('取数用错人','Wrong reader'),'scope-mismatch'],
        [t('修复后','After'),t('订单与取数一致','Matching actor'),'passed'],
        [t('缺一次取数','Missing read'),t('不能判断','Insufficient evidence'),'incomparable']
      ]}
    },
    repair:{
      label:t('修复与拦错版','Fix and reject a mismatch'),
      title:t('修好小林的订单，再故意拿错一次镜像','Fix the order, then try the wrong image'),
      action:t('先改本地代码，再做一次会被拦住的发布。让入口仍然服务 v1。','Change the local code. Deliberately mismatch the expected release and candidate. Keep v1 serving the desk.'),
      plain:t('修复串号，再试发一个版本号不符的镜像，确认旧版仍能用。','Fix the mix-up. Try releasing a mismatched image and check that the old version still serves traffic.'),
      elpis:t('修好串号，再试试发错版本会不会被拦住。','Fix the mix-up and test whether a wrong version is blocked.'),
      help:t('发错版本后，店员还能查货吗？','Can staff still check stock after the rejected release?'),
      commands:t('跑 npm run lesson -- fix，核对身份绑定和版本改动。跑 npm test 和 npm run snapshot，复核后 npm run snapshot -- --reviewed，再 npm run wrong。确认 v1 仍在线。核对 version-mismatch、previous-verified 和 .shop/window-wrong。','Run npm run lesson -- fix and inspect the binding and revision. Run npm test and npm run snapshot. After review run npm run snapshot -- --reviewed and npm run wrong. Confirm v1 is still live. Check version-mismatch, previous-verified and .shop/window-wrong.'),
      difference:t('直接聊要自己写版本检查。练习包用 Docker 脚本拦错版，另装 Elpis Deploy 可以查看它的拒绝原因和旧版复查记录。','Codex alone needs a version check. The lab uses a Docker script. A separate Elpis Deploy installation reports the rejection and rechecks the old version.'),
      check:t('新版本被拦下。回到网页再查一次，仍然是 v1，北店依然有 7 把。','The new version is rejected. Check the page again. It still shows v1 and North has 7 hammers.'),
      notes:t('不要强推。比对 .shop/v1、.shop/v2 和 .shop/route 中的摘要。保留旧容器及本次证据，定位失败环节。','Do not force a rollout. Compare .shop/v1, .shop/v2 and .shop/route. Preserve running capacity and evidence while diagnosing.'),
      lab:{heading:t('同样返回 HTTP 200','Both return HTTP 200'),choices:[
        [t('版本不符','Mismatch'),t('维持旧版','Keep the old release'),'version-mismatch'],
        [t('版本相符','Match'),t('再验店员查货','Check the business flow'),'verify']
      ]}
    },
    upgrade:{
      label:t('上线修复版','Roll out v2'),
      title:t('店员继续查货，两个实例依次换成 v2','Keep serving while both workers move to v2'),
      action:t('先让另一份接单，等旧请求结束，更新一份并验证后再更新下一份。入口持续用同一份登录查货。','Route to the other worker and drain pending calls. Replace and verify one worker at a time while the same signed-in probe keeps querying.'),
      plain:t('逐份升级，边发边查库存，核对修复前后的查货身份。','Update one copy at a time, keep checking stock and compare who read it before and after.'),
      elpis:t('在本机发布修复版，确认没再串号。','Release the fix locally and verify the order uses the right identity.'),
      help:t('升级时有哪次查货失败了吗？','Did any lookups fail during the update?'),
      commands:t('在 shop 跑 npm run upgrade，再跑 npm run compare 和 npm run replicas。给出新旧 runId、实际取数身份、缺证据时的判定和 .shop/window-upgrade 里的失败数。对照 scope-mismatch、passed 和缺记录的 incomparable。','Run npm run upgrade, npm run compare and npm run replicas. Show both run IDs, actual readers, missing evidence verdict and failure count in .shop/window-upgrade. Compare scope-mismatch, passed and incomparable when evidence is missing.'),
      difference:t('直接聊要自己写判断规则。Elpis Eval 能按事先定好的规则对照两个版本，缺记录时会说无法判断。','Codex alone needs comparison logic. Elpis Eval checks both versions against rules you define and flags cases where evidence is missing.'),
      check:t('网页显示 v2。小林下单、小林查货。更新期间查货失败 0 次，缺记录的对照应得到「无法判断」。','Look for v2. Lin now places the order and reads stock. Expect zero failed probes and an inconclusive verdict when a record is missing.'),
      notes:t('若有 403、502、数量错误或判定缺失，保留 .shop/window-upgrade 和两个原始编号，检查路由、会话和取数事件，暂停后续推广。','For 403, 502, wrong stock or missing evidence keep .shop/window-upgrade and both IDs. Check routing, session and read events before any further rollout.')
    },
    9:{
      label:t('回退与收尾','Roll back and clean up'),
      title:t('撤回新版，店员到底用上了哪一版？','After rollback, which version serves the clerk?'),
      action:t('只在本机练习撤回。v1 含演练故障，普通查货恢复后，还要确认旧问题也会回来。','Rehearse locally only. Version 1 includes a training fault. Check for its return even if normal lookups succeed.'),
      plain:t('退回上一版，复查库存和旧问题，然后清理本次演练资源。','Roll back, check stock and the old fault, then clean up this lab’s resources.'),
      elpis:t('回退上一版，复查串号，再清理演练容器。','Roll back, check the mix-up again, then remove the lab containers.'),
      help:t('清理后，还能查到原来的订单记录吗？','Can we still retrieve the old order after cleanup?'),
      commands:t('运行 npm run rollback 和 npm run replicas。确认 .shop/window-rollback 回到 v1 后跑 npm run incident、npm run audit。展示旧问题，再 npm run stop 回收本练习容器。','Run npm run rollback and npm run replicas. Confirm v1 in .shop/window-rollback. Run npm run incident and npm run audit to reproduce the old defect, then npm run stop.'),
      difference:t('直接聊可以重新发布旧镜像。另装 Elpis Deploy 能按操作号回退并核验版本。无论哪种，都得亲自查货，数据库恢复还要另测。','Codex can redeploy the old image. The optional Elpis Deploy tool rolls back by operation ID and verifies the version. Test stock and database recovery separately.'),
      check:t('回到 v1，北店 7 把、南店 3 把，模拟订单又用了小吴的身份。清理后网页回到 dev。用完可说「关闭查货台」。','Expect v1, 7 in North, 3 in South and Wu reading again. After cleanup the page returns to dev. Say “Close the desk” when finished.'),
      notes:t('本机地址只能在这台电脑打开。真机上线前需要正式登录、共享会话、真实库存、域名与可信 HTTPS、备份恢复和监控。在获准环境用同一账号重走升级和回退。不要部署带故障的教学版到公网。','A phone cannot use the computer’s localhost. Plan real login, shared sessions, inventory, trusted HTTPS, backups, monitoring and a restore rehearsal on an approved host. Do not deploy the training fault publicly.')
    }
  };
}
