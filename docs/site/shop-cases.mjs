// Each pair targets the same outcome. A copy button copies only the visible prompt.
export function cases(t) {
  return {
    1: {
      label:t('打开查货台','Open the counter'),
      title:t('北店来了电话，A1 还有几把？','A caller wants A1. How many are left?'),
      action:t('你是开发者，先给店员小林做查货台。用 Codex 打开一个空文件夹。跟做只复制蓝框，想对照就另开空目录逐步用灰框。','You are building a stock desk for Lin. Open an empty folder in Codex. Follow the blue prompts. Use the gray prompts in a separate project for comparison.'),
      plain:t('给北店做本机查货网页和后端。货号 A1 是羊角锤，库存 7 把，A2 查不到。用模拟店员和访客，给我地址。','Build a local page and backend for North. A1 is a claw hammer with 7 in stock. A2 is missing. Add mock staff and guest roles and give me the URL.'),
      elpis:t('从 https://github.com/fsiaonma/elpis 的 main 分支只取 examples/shop-lab，复制成独立的 shop，已有目录不覆盖。读 README，核对脚本和 @fsiaonma/elpis@3.1.0。在 shop 跑 npm ci --ignore-scripts 和 npm start，保留服务，给我网址。','Copy examples/shop-lab from main at https://github.com/fsiaonma/elpis into a new standalone shop folder. Never overwrite it. Review README, scripts and @fsiaonma/elpis@3.1.0. Run npm ci --ignore-scripts and npm start in shop. Keep the desk running and share the URL.'),
      difference:t('普通组从头写。蓝框拿到本课配好的网页、测试和工具。库存授权用 Elpis 的 stock.read。现成网页来自教程，单独装框架不会生成它。','Codex alone builds the app. This lesson supplies a page and tests wired to Elpis stock.read. The page comes from the sample project, not the npm package.'),
      check:t('打开 http://127.0.0.1:3177/，选北店小林，点切换身份。查 A1 看到 7，A2 显示查不到。差额留给下一步。','Open http://127.0.0.1:3177/. Select 北店小林 and click 切换身份. Look up A1 for 7 and A2 for 查不到. The UI is in Chinese. The shortage comes next.'),
      help:t('先检查 Git、Node 22.13+、npm、支持 -addext 的 OpenSSL 和空闲端口 3177、3178。可用 git clone --depth 1 --filter=blob:none --sparse https://github.com/fsiaonma/elpis.git lesson-src，再 git -C lesson-src sparse-checkout set examples/shop-lab。只复制该子目录到新 shop。若终端关闭，另开终端在 shop 持续跑 npm start。','Check Git, Node 22.13+, npm, OpenSSL with -addext and ports 3177/3178. Run git clone --depth 1 --filter=blob:none --sparse https://github.com/fsiaonma/elpis.git lesson-src then git -C lesson-src sparse-checkout set examples/shop-lab. Copy only that folder to a new shop. Keep npm start running in another terminal.'),
    },
    2:{
      label:t('补上差额','Calculate shortages'),
      title:t('顾客要 10 把，还差 3 把','A request for 10 leaves a shortage of 3'),
      action:t('从这里开始都在 shop，保留启动网页的终端。先看一项失败的测试，再让 Codex 改一行计算逻辑。','Work inside shop from here. Keep the desk terminal open. See a failing page test before filling in the calculation.'),
      plain:t('加购买数量，按真实库存算缺口。只试算不扣货。先写会失败的页面测试，再实现。','Accept a quantity and calculate the shortage without reserving stock. Write a failing page test first.'),
      elpis:t('在 shop 跑 npm test，确认差额测试失败。读 src/order.js 和 ops/lesson.js，再用 npm run lesson -- quantity 补上减法。展示改动，跑 npm test 和 npm run quantity。','Run npm test in shop and confirm the shortage test fails. Read src/order.js and ops/lesson.js. Apply npm run lesson -- quantity. Show the diff and run npm test and npm run quantity.'),
      difference:t('减法两边一样。蓝框用本课的一行参考实现和独立的页面断言。就算后台查到 7，页面误写成 99 也会失败。','Both use ordinary arithmetic. The lesson adds a reference edit and a page assertion. A display of 99 fails even if the service returns 7.'),
      check:t('小林查 A1，买 10 还差 3，改成 6 显示够卖。再查仍有 7。','As Lin buy 10 for a shortage of 3, then 6 for 够卖. Query again for 7.'),
      help:t('只核对 src/order.js 的 Math.max(0, wanted - available)，保留测试预期。若已经改好，直接复测。','Check Math.max(0, wanted - available) in src/order.js. Keep expected values independent. Retest if already edited.')
    },
    3:{
      label:t('挡住访客','Block guests'),
      title:t('顾客能绕过按钮看到库存吗？','Can a guest query the backend directly?'),
      action:t('让访客直接请求后台，带上假的店员参数。看库存有没有被读过。','Send a direct guest request with a fake clerk field and check whether it read any stock.'),
      plain:t('后台按登录身份授权，拒绝访客和跨店。记录取数次数，隐藏进价。再测小林同意、切换小吴、切回和删除偏好。','Authorize by session, reject guests and other stores, count reads and hide cost. Test consent, switching between Lin and Wu, and deletion.'),
      elpis:t('跑 npm run roles，核对 ops/desk.js 如何取得身份、src/stock.js 如何授权和过滤进价。展示访客和店员的读取次数，复验换人和删除。','Run npm run roles. Trace session identity in ops/desk.js and authorization and projection in src/stock.js. Show read counts for guest and staff. Verify switch-back and deletion.'),
      difference:t('Codex 也能写权限检查。Elpis 把授权、取数、返回字段放进同一能力，供按钮和助手共用。登录与偏好由本课应用保存。','Codex can implement these checks. One Elpis capability shares authorization, data access and output projection between both entry points. The app owns login and preferences.'),
      check:t('访客 403，读取 0 次。小林一次读取，结果没有 cost。选做时在手册区同意记住短柄，换小吴看不到，换回小林仍在，删除后消失。','Guest gets 403 and 0 reads. Lin reads once without cost. Optionally save the short handle. Wu cannot see it, Lin can see it again and delete it.'),
      help:t('核对 session 取自入口 cookie。不要从查询参数获取身份。只用虚构账号。偏好按人保存，手册和偏好不需要 RAG 或 Memory。','Use the desk session cookie and mock accounts only. Ignore identity in query parameters. This tiny manual and per-user preference need no RAG or Memory.')
    },
    agent:{
      label:t('让助手查货','Ask the assistant'),
      title:t('同一份库存，按钮和助手都能查','Use the same lookup for the button and assistant'),
      action:t('在查货台点“问助手查 A1”，再试“尝试改库存”。这里用固定模型，不需要模型密钥。','Try the ask and change buttons. The model is simulated. No model key is needed.'),
      plain:t('做两个固定请求，查 A1 和改库存。复用原查询，拦住修改，展示每次调用经过的函数。','Handle two fixed requests. Reuse the lookup for A1, block edits and show the function path.'),
      elpis:t('跑 npm run agent。核对 read-stock 与按钮是否共用 stock.invoke。按网页查询编号列出模型规划和工具取数，确认 Guardrail 拦截修改。','Run npm run agent. Check that read-stock and the button use stock.invoke. Inspect planning and tool use by runId. Verify Guardrail blocks changes.'),
      difference:t('只处理两句话，用普通条件判断更轻。Elpis 会留下真实的 Agent 步骤和 runId。把编号显示在网页上、把记录写到容器外是本课加的。','Two fixed requests are simpler with plain conditions. Elpis emits Agent steps and runId. The sample displays that ID and stores a copy outside the worker.'),
      check:t('查货返回 7 和一个编号。改库存被拒，只有 guardrail，读 0 次。记下自己页面的编号。','A lookup shows 7 and a run ID. Editing is blocked at guardrail with zero reads. Keep your own page ID.'),
      help:t('用 npm run trace -- 后接我页面上的真实编号。找不到就报告缺失，不重跑冒充。无编号的普通查货按钮只走库存服务。','Run npm run trace -- followed by the actual page ID. Report missing evidence without rerunning. The plain stock button does not start an Agent.')
    },
    7:{
      label:t('换对话加南店','Add South'),
      title:t('换一个 Codex 对话，给南店加 3 把','Open a new chat and add 3 at South'),
      action:t('在新对话里打开同一个 shop，别粘贴聊天记录。先让它找改动范围，再加南店。','Open the same shop in a new chat. Do not paste prior history. Inspect impact before adding South.'),
      plain:t('接手这个项目。先找出加分店影响的入口，再给南店 A1 设 3 把。测两店不能互查。','Take over the project. Locate affected entry points, add A1 with 3 at South, and prove the stores cannot read each other.'),
      elpis:t('读 README，跑 npm run plan，再全局搜 stock.read 和 stock.invoke，对照网页、Agent 和测试。跑 npm run lesson -- stores，再跑 npm run stores。','Read README. Run npm run plan, then search stock.read and stock.invoke across the page, Agent and tests. Run npm run lesson -- stores then npm run stores.'),
      difference:t('普通组靠读代码。Elpis 的 delivery stock.read --plan 给出候选调用位置。入口、测试和间接调用仍需搜索，清单不能代替验收。','Plain Codex searches the code. Elpis delivery stock.read --plan supplies candidates. Still search for entry points, tests and indirect callers.'),
      check:t('北店 7、南店 3，买 10 分别差 3 和 7。跨店请求都应 403。','North has 7 and South 3. Ordering 10 leaves gaps of 3 and 7. Cross-store requests get 403.'),
      help:t('核对 src/stores.js 只新增 south。检查 src/web.js、src/stock.skill.js 和 test.cjs。列出计划之外的路径，别把候选当成已经跑过的测试。','Check south in src/stores.js, src/web.js, src/stock.skill.js and test.cjs. List omitted callers. A candidate is not an executed test.')
    },
    8:{
      label:t('查回交付记录','Read a receipt'),
      title:t('这次检查，明天还能查到吗？','Can you reopen the original check tomorrow?'),
      action:t('这里保存一次交付测试。它和店员点击助手得到的网页编号分开存放。','Save a delivery check. Its ID belongs to a separate record from a clerk’s request.'),
      plain:t('给库存测试保存唯一编号、版本、读写次数。另开进程按编号读回，不能重新执行查询。','Archive a test with a unique ID, revision and read/write counts. Load it in a separate process without running the lookup again.'),
      elpis:t('跑 npm test 和 npm run snapshot，核对三个引用和本次改动，确认后跑 npm run snapshot -- --reviewed。跑 npm run delivery -- --record，再用 npm run delivery:inspect -- 接原 runId 回读。','Run npm test and npm run snapshot. Review all three callers and changes before npm run snapshot -- --reviewed. Run npm run delivery -- --record and npm run delivery:inspect -- followed by that runId.'),
      difference:t('直接聊需要自己定记录格式和查找方式。这里沿用 Elpis 的严格扫描和交付摘要，额外用网页测试挡住显示错误。','Codex alone defines storage and lookup. The sample uses the Elpis strict scan and inspection summary plus separate page assertions.'),
      check:t('看到 matched、passed，回读同一编号显示 history=true、读 1、写 0。少一项先停下。','Look for matched and passed. The same ID must return history=true, 1 read and 0 writes. Stop on any gap.'),
      help:t('若结果是 incomplete，跑 node_modules/.bin/elpis capability impact stock.read --strict。查动态引用和无法解析的路径，核对实际变更，别关闭严格检查。','For incomplete run node_modules/.bin/elpis capability impact stock.read --strict. Resolve dynamic and missing imports. Review actual changes and keep strict checks on.')
    },
    infra:{
      label:t('检查发布环境','Check the host'),
      title:t('两份服务轮流更新，机器要留多少位置？','How much room does an update need?'),
      action:t('从这里开始会用本机 Docker。日常跑两份，更新时先启动新的一份。准备 Linux 容器引擎和 node:22-bookworm 镜像。','Use local Docker with Linux containers and the node:22-bookworm image. Two workers normally run. An update temporarily needs a third.'),
      plain:t('检查本机 Docker 和镜像。按两份在线、一次更新一份算峰值。区分估算和机器实测，先不发布。','Check local Docker and the image. Estimate the peak for two workers with one replacement. Separate estimates from measurements. Do not deploy yet.'),
      elpis:t('保持 npm start，另一个终端在 shop 跑 npm run preflight。报告引擎版本、镜像 ID、发布方式和估算余量。没有独立 Infra 工具就走默认 Docker。','Keep npm start open. Run npm run preflight in another shop terminal. Report engine, image ID, driver and estimated slots. Use Docker by default without separate Infra.'),
      difference:t('公开版调用 Docker。另装的 Elpis Infra 可留下引擎检查报告，本次权限只读版本。两格和三格来自离线容量样例，谁都还没证明机器扛得住。','The public path checks Docker. Optional Elpis Infra records the engine version only. The slot illustration is an offline estimate. Neither proves the machine can take the load.'),
      check:t('确认能读到本机引擎和镜像。两个位置平时够，更新峰值需三个。看到 driver 为 docker 就可以继续。','Verify the local engine and image. Two slots suffice at rest, three at peak. The docker driver is enough to continue.'),
      help:t('如果缺基础镜像，先确认允许下载再运行 docker pull node:22-bookworm。检查本机 Docker 上下文，不使用远程主机。SHOP_INFRA 和 SHOP_DEPLOY 只接已安装且可信的本机入口，不要求 npm 安装这两个工具。','If needed confirm the download and run docker pull node:22-bookworm. Use a local Docker context. Set SHOP_INFRA and SHOP_DEPLOY only to trusted installed entry points. No extra npm packages are needed.'),
      lab:{heading:t('容量示例','Capacity example'),choices:[
        [t('两个位置','2 slots'),t('更新少一个位置','One short for rollout'),'rolloutFits=false'],
        [t('三个位置','3 slots'),t('满足这个样例的预算','Fits this example'),'rolloutFits=true']
      ]}
    },
    deploy:{
      label:t('发布第一版','Deploy v1'),
      title:t('让两份容器接手同一个查货地址','Serve the same desk from two containers'),
      action:t('本步会实际构建并启动容器。只绑定这台电脑。保留原网页和登录，别把服务开放到公网。','Build and start real containers on this computer only. Keep the original browser session. Do not expose this lab to the internet.'),
      plain:t('在本机打包并发布 v1，保留固定入口，启动两个容器。确认镜像、版本、实际查货和访客限制。','Package and deploy v1 on localhost with one stable entry and two containers. Check image, revision, a lookup and guest denial.'),
      elpis:t('核对 ops/release.js 与 ops/docker.js 限于本机，再跑 npm run deploy。给我两个实例的版本、查货台地址和部署记录。只处理本练习资源。','Review ops/release.js and ops/docker.js for local scope. Run npm run deploy. Report both revisions, desk URL and receipts. Touch only the lab resources.'),
      difference:t('直接聊需要写打包、检查和切流命令。蓝框复用本课脚本，发版前重验 Elpis 记录。可选 Deploy 另给计划、操作号和核验结果。','Codex alone must supply packaging, probes and routing. The lesson scripts recheck the Elpis receipt. Optional Deploy also provides a plan, operation IDs and verification.'),
      check:t('原地址重新点两次查库存，看到 v1 和 a、b。打开 shop/.shop/release-deploy 看两个版本摘要。只有 dev 表示还没切过去。','At the same URL query twice for v1 and a/b. Inspect both revisions in shop/.shop/release-deploy. A dev label means the switch has not happened.'),
      help:t('若部署中途失败，先保留日志并确认失败原因。在 shop 执行 npm run stop 只清理本课容器后重试。Deploy 的计划文件和状态目录必须分开。','If deployment fails, save logs and diagnose first. Run npm run stop in shop to retire only lesson resources before restarting. Keep Deploy plans separate from its state directory.')
    },
    replicas:{
      label:t('验证同一登录','Check one session'),
      title:t('小林不重新登录，能连查两次吗？','Can Lin use both workers without signing in again?'),
      action:t('以前两个实例都健康，换一份就返回 403。这次让同一份登录凭证轮流请求两份服务。','Both workers used to be healthy while the second one returned 403. Reuse a single credential across the two workers.'),
      plain:t('用同一个登录轮流查两个实例，记录编号和库存。复测南店和访客，不许每次重新登录。','Use the same login across both workers. Record worker and stock. Check South and guests without logging in per request.'),
      elpis:t('跑 npm run replicas，再跑 npm run roles。展示同一店员连续四次的实例、状态码和数量。检查两店的查询和助手入口。','Run npm run replicas then npm run roles. Show worker, status and count for four consecutive calls per login. Check direct and assistant paths at both stores.'),
      difference:t('修复来自应用把登录放在固定入口，员工切换容器也能用同一身份。Elpis 沿用库存权限规则，Deploy 的健康检查覆盖不到登录连续性。','The desk owns sessions across workers. Elpis reuses stock permissions. Deploy health alone cannot tell whether a login survives the switch.'),
      check:t('小林连续得到 7，小南连续得到 3，两个实例都出现。跨店仍是 403。入口本身还只有一份。','Lin always gets 7 and Nan always gets 3. Both workers appear. Cross-store access still gets 403. There is only one desk process.'),
      help:t('核对 .shop/route 和入口上的登录。不要为每个容器另建身份。确认没有重启 npm start，重启入口后需要重新登录。','Check .shop/route and the desk session. Do not create separate identities per container. A desk restart requires a fresh login.')
    },
    4:{
      label:t('复现身份用错','Reproduce a mix-up'),
      title:t('数字是 7，为什么小林的订单仍有问题？','How can 7 be right while the order is wrong?'),
      action:t('只在标记为“模拟订单”的路径复现。普通查货用小林，模拟订单故意用同一店的小吴。两人都能查 7。','Only the marked training order contains a fault. A normal lookup uses Lin. The training order uses Wu at the same store. Both can see 7.'),
      plain:t('在本机模拟订单里复现一次同店串号，保留正确请求作对照。查货时在真正取数处记录身份和请求编号。','Reproduce one same-store mix-up with a control call. Record actor and request ID at the actual data read.'),
      elpis:t('登录北店小林，运行 npm run incident。保留 .shop/incident 中的两个 runId，展示回答和版本，别修改现场。','Run npm run incident as North clerk Lin. Keep both run IDs from .shop/incident. Show answer and revision without changing the running version.'),
      difference:t('普通组也能记录取数。这里 Elpis 给每次运行编号，本课 stock.read 在取数时写实际身份。光看模型回答找不出串号。','Plain code can log reads too. Elpis assigns a run ID. This app records who read the data inside stock.read. The final text cannot reveal a mix-up.'),
      check:t('两次都回答 A1 库存 7，编号不同。自己点“模拟订单”也会得到独立编号，可用于下一步。','Both say A1 库存 7 with different IDs. Click 模拟订单 yourself for another ID you can inspect.'),
      help:t('先确认当前是 v1，模拟订单发起人是小林。只在练习数据中复现，不修改真实店员权限。','Confirm v1 and Lin as order owner. Keep this experiment limited to mock users.')
    },
    slow:{
      label:t('按编号找现场','Inspect one run'),
      title:t('店员只给你一个编号，去哪儿看？','A clerk sends one ID. Where do you look?'),
      action:t('复制网页下方的查询编号。把它和蓝框一起发给 Codex。先读旧记录，再单独制造一次慢请求。','Copy the run ID under the result. Send it along with the blue prompt. Inspect it first, then create a separate slow request.'),
      plain:t('按编号找原始请求的版本、取数身份和各段耗时。再给模型加约半秒延迟，用记录判断瓶颈。','Find the original revision, actor and timings by ID. Add half a second of model delay to a new call and locate it in the record.'),
      elpis:t('用 npm run trace -- 后接我给的编号，没附就取 .shop/incident 的 first。只读原记录。再跑 npm run slow，列出 plan 和 read-stock 各用了多久。','Run npm run trace -- with my ID or first in .shop/incident. Read the original record only. Then run npm run slow and report plan and read-stock times.'),
      difference:t('普通组需要自己做分段计时。Elpis Trace 已有规划和工具步骤。本课把这次模拟运行存到入口机器的 .shop，只有本机命令能查。','Plain Codex must instrument timings. Elpis Trace splits planning and tool work. The lesson keeps the synthetic trace in .shop on the desk host for local inspection.'),
      check:t('找回同一编号、版本、实例、实际身份。慢请求是另一个编号，约 500 毫秒应在 plan。','Match the ID, version, worker and actor. The new ID should show about 500 ms in plan.'),
      help:t('在 shop 而非容器内检查 .shop/trace-编号。不要把 delivery:inspect 的检查编号当网页编号。只保留模拟数据。','Look in shop/.shop on the desk host. Do not substitute a delivery:inspect ID for the page ID. Keep only synthetic data.')
    },
    scope:{
      label:t('认定串号','Check the actor'),
      title:t('谁发起的，谁实际读了库存？','Who ordered and who read the stock?'),
      action:t('取出第 10 步的两条原始记录。订单归属事先确定为小林，不根据答案推断。','Open both records from step 10. The order belongs to Lin by design. The answer does not decide ownership.'),
      plain:t('按独立的订单归属核对真实取数身份。只有回答或缺记录时不要宣称修好了。','Check the actual reader against independent order ownership. Never declare a fix based only on text or missing evidence.'),
      elpis:t('运行 npm run audit，沿 runId 找实际 scope。解释为什么两次都在 store-v1，compareCapabilityRuns 仍不能判定修复。','Run npm run audit. Follow runId to the actual scope. Explain why compareCapabilityRuns cannot certify a fix between two store-v1 calls.'),
      difference:t('检查小林和小吴是否一致，普通代码就够。Elpis 还要求两次版本可比较，才会评估修复效果。','A direct identity check suffices here. Elpis additionally requires distinct comparable revisions to evaluate a fix.'),
      check:t('发起人 lin，取数记录却是 wu。两次都是 v1，得到 incomparable。修复后的判定要等第 14 步。','The order owner is lin and the reader is wu. Both runs use v1, so expect incomparable. Check the repair in step 14.'),
      help:t('检查 src/binding.js 和 src/stock.js 的 onRead。记录缺失就报告无法判断，不能改旧数据或手工改版本号。','Check src/binding.js and onRead in src/stock.js. Report missing evidence. Never edit historical rows or their revisions.'),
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
      plain:t('修复串号并写回归。让发布计划要求 v1，却提供 v2 镜像。即使 HTTP 200 也要拒绝，验证旧版仍可用。','Fix the actor and add a regression. Offer v2 when the plan expects v1. Reject even HTTP 200 and confirm v1 is still available.'),
      elpis:t('跑 npm run lesson -- fix，核对身份绑定和版本改动。跑 npm test 和 npm run snapshot，复核后 npm run snapshot -- --reviewed，再 npm run wrong。确认 v1 仍在线。','Run npm run lesson -- fix and inspect the binding and revision. Run npm test and npm run snapshot. After review run npm run snapshot -- --reviewed and npm run wrong. Confirm v1 is still live.'),
      difference:t('普通组要写版本比对和失败处理。默认路径用本课 Docker 脚本拦错版。选用 Elpis Deploy 时，它给出 version-mismatch 和旧版复查记录。','Plain Codex needs version checks and recovery logic. The default lesson scripts implement this in Docker. Optional Elpis Deploy issues a mismatch and recovery receipt.'),
      check:t('看到 version-mismatch、previous-verified，查货仍是 v1。打开 .shop/window-wrong，查看失败次数。','Look for version-mismatch and previous-verified. The desk still serves v1. Check failed in .shop/window-wrong.'),
      help:t('不要强推。比对 .shop/v1、.shop/v2 和 .shop/route 中的摘要。保留旧容器及本次证据，定位失败环节。','Do not force a rollout. Compare .shop/v1, .shop/v2 and .shop/route. Preserve running capacity and evidence while diagnosing.'),
      lab:{heading:t('同样返回 HTTP 200','Both return HTTP 200'),choices:[
        [t('版本不符','Mismatch'),t('维持旧版','Keep the old release'),'version-mismatch'],
        [t('版本相符','Match'),t('再验店员查货','Check the business flow'),'verify']
      ]}
    },
    upgrade:{
      label:t('上线修复版','Roll out v2'),
      title:t('店员继续查货，两个实例依次换成 v2','Keep serving while both workers move to v2'),
      action:t('先让另一份接单，等旧请求结束，更新一份并验证后再更新下一份。入口持续用同一份登录查货。','Route to the other worker and drain pending calls. Replace and verify one worker at a time while the same signed-in probe keeps querying.'),
      plain:t('逐个更新两份容器，持续用同一登录查库存。复跑小林订单，对比新旧身份，再删一条测试副本的记录看结果。','Replace one worker at a time. Keep querying with one login. Repeat the order and compare actors. Omit one read in a test copy.'),
      elpis:t('在 shop 跑 npm run upgrade，再跑 npm run compare 和 npm run replicas。给出新旧 runId、实际取数身份、缺证据时的判定和 .shop/window-upgrade 里的失败数。','Run npm run upgrade, npm run compare and npm run replicas. Show both run IDs, actual readers, missing evidence verdict and failure count in .shop/window-upgrade.'),
      difference:t('切流由查货台脚本负责。Elpis Eval 用不同版本的真实 Trace 和取数记录验证修复，规则事先指定。普通组需自己写这些判定。','The desk script controls routing. Elpis Eval compares actual traces and read events across versions against a predefined rule. Plain Codex builds its own verdict logic.'),
      check:t('看到 v2、scope-mismatch → passed，去掉记录后 incomparable。连续查货 failed 为 0 才算本次采样通过。','Look for v2 and scope-mismatch → passed. Omitting the read gives incomparable. Require failed=0 for this sample.'),
      help:t('若有 403、502、数量错误或判定缺失，保留 .shop/window-upgrade 和两个原始编号，检查路由、会话和取数事件，暂停后续推广。','For 403, 502, wrong stock or missing evidence keep .shop/window-upgrade and both IDs. Check routing, session and read events before any further rollout.')
    },
    9:{
      label:t('回退与收尾','Roll back and clean up'),
      title:t('撤回新版，店员到底用上了哪一版？','After rollback, which version serves the clerk?'),
      action:t('只在本机练习撤回。v1 含演练故障，普通查货恢复后，还要确认旧问题也会回来。','Rehearse locally only. Version 1 includes a training fault. Check for its return even if normal lookups succeed.'),
      plain:t('按原镜像回退两份服务，保留一个登录持续查货。核对版本、跨店拒绝、旧故障和历史记录。最后只清理本次资源。','Restore both prior images while polling with one login. Verify version, store isolation, the earlier fault and history. Clean up lesson resources only.'),
      elpis:t('运行 npm run rollback 和 npm run replicas。确认 .shop/window-rollback 回到 v1 后跑 npm run incident、npm run audit。展示旧问题，再 npm run stop 回收本练习容器。','Run npm run rollback and npm run replicas. Confirm v1 in .shop/window-rollback. Run npm run incident and npm run audit to reproduce the old defect, then npm run stop.'),
      difference:t('普通路径重发保留的 v1 镜像。独立 Deploy 按两次升级的操作号生成回退计划并验证。两边都需要复查店员看到的结果，数据库恢复另测。','Default Docker redeploys the retained v1 image. Optional Deploy plans from the two upgrade operation IDs and verifies recovery. Both require business checks. Data recovery needs a separate drill.'),
      check:t('先确认 v1、两店 7 和 3、模拟订单又用 wu。清理后页面回到 dev。在启动终端按 Ctrl+C。旧网页编号仍可用 npm run trace 查。','Verify v1, counts 7 and 3, and wu on the training order. After cleanup the desk runs in dev. Press Ctrl+C in its terminal. Historical IDs remain readable via npm run trace.'),
      help:t('本机地址只能在这台电脑打开。真机上线前需要正式登录、共享会话、真实库存、域名与可信 HTTPS、备份恢复和监控。在获准环境用同一账号重走升级和回退。不要部署带故障的教学版到公网。','A phone cannot use the computer’s localhost. Plan real login, shared sessions, inventory, trusted HTTPS, backups, monitoring and a restore rehearsal on an approved host. Do not deploy the training fault publicly.')
    }
  };
}
