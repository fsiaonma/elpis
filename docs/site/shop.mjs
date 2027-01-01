import { cases } from './shop-cases.mjs';

// Keep each comparison about the same outcome. Copy only what the reader sees.
function lessons(tr) {
  return {
    1: {
      label: tr('查库存', 'Look up stock'),
      title: tr('输入 A1，查到 7 把锤子', 'Enter A1 and find 7 hammers'),
      action: tr('新建一个空文件夹，用 Codex 打开。前四步在同一个对话里做，每步只发蓝框里的话。',
        'Open an empty folder in Codex. Send just the blue prompt. Stay in the same chat for the first four steps.'),
      plain: tr('帮我做个本机查库存网页。输入货号 A1，显示「羊角锤，库存 7 把」。其他货号提示查不到。做好后给我网址。',
        'Build a local stock page. Show “Claw hammer, 7 in stock” for item A1 and “Not found” for other codes. Send me the URL.'),
      elpis: tr('用 @fsiaonma/elpis@3.1.0 的 Agent 模板建 shop，做个本机网页，用模板的 stock.read 查库存。A1 显示「羊角锤，库存 7 把」，其他货号提示查不到。在 shop 目录跑测试、启动网页，给我网址。',
        'Create shop with the @fsiaonma/elpis@3.1.0 Agent starter. Add a local page using its stock.read. Show “Claw hammer, 7 in stock” for A1 and “Not found” otherwise. Run tests and start the site from inside shop. Send me the URL.'),
      difference: tr('直接聊，Codex 自己写查询。Elpis 模板已经写好查询和测试，网页仍要 Codex 写。只做这个页面，直接聊更简单。',
        'Codex can write the lookup itself. Elpis supplies a tested lookup, but Codex still builds the page. For this screen alone, plain Codex is simpler.'),
      check: tr('打开 Codex 给的链接。查 A1 应显示 7 把，换 A2 应提示查不到。让 Codex 指出网页调用 shop/src/stock.js 的位置，确认 7 不是写死在网页里的。',
        'Open the URL. A1 should show 7, A2 should be missing. Ask Codex to show where the page calls shop/src/stock.js. Check that the page never hardcodes 7.'),
      help: tr('检查 Node.js 22.12+ 和 npm 9+。仅在空目录 npm init -y，再 npm install --save-exact @fsiaonma/elpis@3.1.0 --ignore-scripts。先运行 node node_modules/@fsiaonma/elpis/starter/start.cjs agent shop 预览，核对后加 --write 生成。已有 shop 就检查并继续，不要覆盖。进 shop 读 AGENTS.md，npm install --ignore-scripts 后 npm test。用服务端的北仓店员身份调用 stock.invoke，页面只展示货号、名称和数量。npm start 只跑一次示例。另开本机服务，保持运行。若报 CAPABILITY_NOT_FOUND，确认启动目录是含 elpis.capabilities.json 的 shop。只用模拟数据，不接模型或外部服务。',
        'Check Node.js 22.12+ and npm 9+. Only in an empty folder run npm init -y and npm install --save-exact @fsiaonma/elpis@3.1.0 --ignore-scripts. Preview node node_modules/@fsiaonma/elpis/starter/start.cjs agent shop and review before adding --write. Resume an existing shop without overwriting. In shop read AGENTS.md, run npm install --ignore-scripts and npm test. Call stock.invoke as north staff on the server. Expose only code, name and count. npm start runs a one-off demo. Keep a separate local web server running with mock data and no external model or service. For CAPABILITY_NOT_FOUND verify the server starts in shop alongside elpis.capabilities.json.'),
      doc: 'guide/codex-3.1'
    },
    2: {
      label: tr('算差几把', 'Check an order'),
      title: tr('顾客要 10 把，还差几把？', 'Can we sell 10 hammers?'),
      action: tr('接着改刚才的网页。让店员输入顾客要买的数量，先算一下，别真的扣库存。',
        'Keep the page you just made. Let the clerk check a quantity without actually selling anything.'),
      plain: tr('加一个「想买几把」输入框。顾客要的比库存多就显示还差几把，够就说够卖。只试算，不扣库存。',
        'Add a quantity field. Say how many are missing or that we have enough. Do not deduct any stock.'),
      elpis: tr('加一个「想买几把」输入框。用 stock.read 查到的实际库存算差额，显示还差几把或够卖。只试算，不扣库存。',
        'Add a quantity field. Compare it with the actual count from stock.read. Show how many are missing or that we have enough. Do not deduct stock.'),
      difference: tr('这一步两边都要写减法。Elpis 能沿用上一步的库存查询，直接用 Codex 也能复用已有代码。这一步看不出框架优势。',
        'Both versions need subtraction. Elpis reuses stock.read and Codex can reuse its own lookup just as well. This step shows no clear framework advantage.'),
      check: tr('在网页查 A1。输入 10 应显示还差 3 把，改成 6 应显示够卖。刷新再查，库存仍是 7 把。',
        'Look up A1. Enter 10 and expect a shortage of 3. Enter 6 and expect enough stock. Refresh and confirm 7 remain.'),
      help: tr('请核对数量来自刚才的查询结果。只接受正整数。补测 7 把刚好、空值、负数和 A2 查不到，不要让网页沿用上次的数量，保持本机服务运行。',
        'Use the latest lookup and accept only positive integers. Test exactly 7, blank, negative and missing A2. Never reuse stale counts. Keep the site running.'),
      doc: 'guide/quick-start'
    },
    3: {
      label: tr('拦住访客', 'Block visitors'),
      title: tr('访客绕过网页，能查到库存吗？', 'Can a visitor bypass the page?'),
      action: tr('给同一张页面加两个模拟身份。店员能查，访客连直接请求后台也不能查。',
        'Add two sample roles. Staff can look up stock. Visitors must be blocked even if they call the server directly.'),
      plain: tr('加店员和访客两种模拟身份。后台先查权限，访客不能读库存，谁都看不到进价。绕过网页直接请求一次，给我看读了几次库存。',
        'Add mock staff and visitor roles. Check access on the server before reading. Block visitors and hide cost from everyone. Call the API directly and report the read count.'),
      elpis: tr('加店员和访客两种模拟身份。后台用 stock.invoke 做权限检查并隐藏进价。用访客直接请求接口，伪造有权限，给我看模板的 reads() 前后差值。再测店员。',
        'Add mock staff and visitor roles. On the server use stock.invoke for access and cost filtering. As a visitor call the API directly with a forged permission flag. Report the change in reads() and retest staff.'),
      difference: tr('直接聊也能写权限和测试。Elpis 模板已有读取前的权限检查、隐藏进价的规则和读取计数。Codex 负责把网页的身份接到这套规则上。',
        'Codex can build the checks from scratch. The starter already checks access before reading, filters cost and counts reads. Codex still connects the server identity.'),
      check: tr('网页切到访客应被拒绝。看 Codex 的接口测试，访客读取 0 次，店员读取 1 次、得到 7 把。两份响应都不能有 cost 字段。',
        'Switch to visitor and expect denial. In the API test expect 0 reads for a visitor and 1 read returning 7 for staff. Neither response should include cost.'),
      help: tr('有 $elpis-security 就用它复查。检查 shop/src/stock.js 的 authorize、execute 和 present。服务端从模拟会话取身份，忽略请求里的 canRead 和 warehouse。对比每次调用前后 reads()，检查真实响应体，别只藏按钮。模拟身份只限本机练习。',
        'Use $elpis-security if available. Inspect authorize, execute and present in shop/src/stock.js. Use the mock server session, ignoring canRead and warehouse in the request. Compare reads() before and after each call and inspect the response body. Mock roles are local only.'),
      doc: 'guide/core'
    },
    4: {
      label: tr('查错答', 'Trace a bad reply'),
      title: tr('查到了 7，为什么只说「已完成」？', 'Why did the assistant say “Done” instead of 7?'),
      action: tr('如果让 AI 替店员回复顾客，它会说对吗？看 Codex 跑模板自带的模拟测试，不用改网页。',
        'Could an AI give the wrong answer to a customer? Watch Codex run the starter’s mock test. Leave the web page alone.'),
      plain: tr('模拟一次助手查到 A1 有 7 把却只回答「已完成」。记录查到了什么、最后说了什么，写测试判断哪一步错了，再验证正确回答。不要改网页。',
        'Simulate an assistant finding 7 A1s but saying “Done”. Log the lookup and reply, test which went wrong and verify the good reply. Leave the page alone.'),
      elpis: tr('在 shop 跑 npm test，找 agent.js 里故意答错的例子。用 Trace 和 Eval 把查到的库存、助手原话和判定列成两行，给我看错在哪。不要改网页。',
        'Run npm test in shop. Find the deliberately bad answer in agent.js. Use Trace and Eval to show two rows with lookup result, exact reply and verdict. Leave the page alone.'),
      difference: tr('直接聊需要项目有日志和判断对错的测试，缺了就得补。Elpis 模板已把每次查货和回答记在一起，并用「必须答出 7」检查结果。这个标准是人定的。',
        'Codex needs logs and a test for a correct answer. The starter already pairs each lookup with its reply and checks a human-written rule that requires the count.'),
      check: tr('两次都查到 7。「已完成」判错，「A1 库存 7」通过。看终端里的 stock.read answer-mismatch -> passed (fixed)。这只证明模拟测试通过。',
        'Both lookups return 7. “已完成” fails and “A1 库存 7” passes. Look for stock.read answer-mismatch -> passed (fixed). This is a mock test only.'),
      help: tr('区分读源码和实际运行。若输出只有摘要，在临时副本里、清理 Trace 前打印两次各自的 runId、工具结果、最终回答和 Eval 判定。不要修改断言。最后在 shop 的 sdd 里记下启动方式、权限规则和已测结果，供新对话接手。',
        'Separate source inspection from observed results. If only a summary prints, use a temporary copy and print each runId, tool result, reply and Eval verdict before Trace cleanup. Keep assertions intact. Save startup, permissions and results in shop/sdd for handoff.'),
      doc: 'guide/observe'
    },
    5: {
      label: tr('记住顾客偏好', 'Save a preference'),
      title: tr('小林想要短柄，换个人还会记错吗？', 'Will another customer see Lin’s preference?'),
      action: tr('选做。给查货页加一小段商品手册和两个模拟顾客，分清商品信息和个人偏好。',
        'Optional. Add a short product manual and two sample customers. Keep facts separate from preferences.'),
      plain: tr('在查货页加一句手册「A1 有长短两种锤柄」，回答时标明出处。小林同意才记住他喜欢短柄，能删除，不能让小吴看到。',
        'Add a manual stating that A1 has long and short handles. Cite it. Save Lin’s preference for a short handle only with consent, allow deletion and keep it hidden from Wu.'),
      elpis: tr('在查货页用 Elpis 的 RAG 查手册「A1 有长短两种锤柄」并显示出处。用 Memory 在小林同意后记住他喜欢短柄。能删除，不能让小吴看到。只用本机模拟数据。',
        'Use Elpis RAG to retrieve and cite “A1 has long and short handles”. With consent, use Memory to save Lin’s short-handle preference. Allow deletion and hide it from Wu. Use local mock data.'),
      difference: tr('直接聊可以用一张表解决。Elpis 提供查资料和存偏好的接口，授权、隔离和删除仍要接好。一句手册用不上复杂检索。',
        'A table would work here. Elpis supplies retrieval and memory APIs. Consent, isolation and deletion still need wiring. One sentence hardly needs a search system.'),
      check: tr('小林不同意就不保存，同意后重进能看到短柄。切到小吴看不到。切回小林删除后重进，偏好消失，手册出处还在。',
        'Lin declines first, then consents and returns to see the preference. Wu sees none. Delete it as Lin and return. Only the manual citation remains.'),
      help: tr('指出 RAG 和 Memory 的实际调用。用本机替身测试，列出顾客隔离键和删除后查不到的证据。如果只写了固定回答，标明未接入。',
        'Show the actual RAG and Memory calls, customer isolation key and lookup after deletion. Use local fixtures. Mark hardcoded answers as unconnected.'),
      doc: 'guide/first-agent'
    },
    6: {
      label: tr('隔离试算', 'Isolate a calculation'),
      title: tr('怎么试跑一段新的补货算法？', 'How can we try a new reorder rule in isolation?'),
      action: tr('选做。假设店员要试一段单独运行的计算程序。这里只检查能否安全启动，没配 Docker 可以跳过。',
        'Optional. Imagine a separate calculation program. Check whether it is allowed to start. Skip if you lack Docker.'),
      plain: tr('用隔离环境试算「买 10 把，库存 7 把」。先测试访客不能执行，再列出运行条件。未经确认不要执行程序，不能改库存。',
        'Plan an isolated calculation for 10 requested and 7 available. Test that visitors cannot execute it. List prerequisites. Do not run without approval or change stock.'),
      elpis: tr('用 Elpis 的 createSandbox 给同一笔 10 把的订单做试算准备。先测访客被拒绝，再列 Docker 条件。未经确认不运行试算，不改库存，不在宿主机补跑。',
        'Prepare the 10-hammer calculation with Elpis createSandbox. Test visitor denial, list Docker prerequisites and wait for approval. No stock writes or host fallback.'),
      difference: tr('直接聊要选隔离方案并接入权限。Elpis 提供沙箱调用和拒绝执行的错误码。普通减法无需沙箱，这里只练习执行边界。',
        'With Codex alone you choose the isolation mechanism. Elpis provides a sandbox API and a denial code. Simple subtraction does not need a sandbox.'),
      check: tr('看 Codex 回复。访客得到 SANDBOX_FORBIDDEN，程序没启动。没有获准运行就写「已跳过」，不能把算出 3 当成沙箱跑通。',
        'Check for SANDBOX_FORBIDDEN and no execution. Mark any unapproved run skipped. Getting 3 by arithmetic does not verify the sandbox.'),
      help: tr('用固定的服务端程序和假输入，先验权限。只列出镜像、断网、资源限制和清理要求。无合适的本机 Docker 环境就停止并说明，不下载镜像或执行外来脚本。',
        'Use fixed server code and mock inputs. Check authorization first. List image, offline, resource and cleanup requirements. Stop without a suitable local Docker setup, without pulling images or running external scripts.'),
      doc: 'ai/sandbox'
    },
    7: {
      label: tr('换对话加分店', 'Add a second store'),
      title: tr('新开一个 Codex 对话，加一家南店', 'Start a new Codex chat and add a second store'),
      action: tr('选做。完成前三步就能试。在新对话里打开同一个 shop 文件夹，不贴旧聊天记录。',
        'Optional after step 3. Open the same shop folder in a fresh chat without pasting your history.'),
      plain: tr('读一下项目。南店也卖 A1，有 3 把。先说会影响哪些地方，再加南店。两店不能互查，原来的访客限制不能变。测完给我链接。',
        'Read the project. South has 3 A1s. Identify affected code, then add South. Block cross-store reads and preserve visitor restrictions. Test and send the URL.'),
      elpis: tr('如已安装，用 $elpis-dev。读 AGENTS.md 和 sdd，跑本地 elpis delivery stock.read --plan，再全局搜一次，指出清单漏了什么。加南店，A1 有 3 把。两店不能互查，访客限制不变。先写测试，做完记录结果并给我链接。',
        'Use $elpis-dev if installed. Read AGENTS.md and sdd. Run local elpis delivery stock.read --plan and compare its callers with a full code search. Add South with 3 A1s. Block cross-store reads and visitors. Test and send the URL.'),
      difference: tr('直接聊靠新对话读代码、找调用方。Elpis 的 Context 给出规则出处，RepoMap 列出可能受影响的调用方。清单可能漏掉新网页，仍要搜代码和跑测试。',
        'Codex can search the project. Context links rules to sources and RepoMap suggests affected callers. It can miss the new web route, so code search and tests still matter.'),
      check: tr('对比 candidateCallers 和全局搜索。not-run 表示还没跑测试。查南店应有 3 把，北仓仍有 7 把。去 sdd 看两店互查和访客被拒的测试结果。',
        'Compare candidateCallers with a full search. not-run means untested. South should see 3 and North 7. Check sdd for tests blocking cross-store reads and visitors.'),
      help: tr('在 shop 先看 ./node_modules/.bin/elpis capability show stock.read 中的规则和证据，再用 ./node_modules/.bin/elpis delivery stock.read --plan。若要复现上方对比，只在原版模板的临时副本里让 web.js 直接引用库存模块，分别放在根目录和 src 下，每次更新相对路径后再跑计划。核对 sdd/001-stock-read/spec.md，先补两店互查读取 0 次的测试，再改实现、声明和记录。保留北仓原测试。',
        'In shop review the rules and evidence in ./node_modules/.bin/elpis capability show stock.read, then run ./node_modules/.bin/elpis delivery stock.read --plan. To replay this example, use a disposable copy of the original starter. Import stock directly from web.js in the root then from src/web.js. Adjust the relative path and rerun the plan each time. Review sdd/001-stock-read/spec.md, test zero cross-store reads first, then update the implementation, declarations and notes. Keep the original tests. Record the results in sdd.'),
      doc: 'guide/repomap',
      lab: {
        heading: tr('网页在哪个目录，影响清单就会不同', 'The scan only covers configured folders'),
        choices: [
          [tr('根目录的 web.js','Root web.js'), tr('模板只扫描 src，漏掉网页','Scan misses the page'), 'src/stock.skill.js'],
          [tr('放进 src 后','Inside src'), tr('清单多出网页入口','Page now detected'), 'src/stock.skill.js + src/web.js']
        ]
      }
    },
    8: {
      label: tr('复查交付记录', 'Review a run'),
      title: tr('昨天的库存检查，今天还能查到吗？', 'Can we inspect a previous stock check?'),
      action: tr('选做。在本机存一次检查的摘要，再按编号查回它。这里用模板的模拟检查，不需要上线。',
        'Optional. Save a summary of a local starter check and retrieve it by ID. No deployment required.'),
      plain: tr('给查库存的测试加一份本机记录，保存版本、读写次数和编号。用编号找回刚才那次检查，别重新跑一次冒充原记录。',
        'Save the stock test version, read and write counts and ID locally. Retrieve the same check by ID without running a replacement.'),
      elpis: tr('在 shop 核对版本和快照，通过后运行 npm run delivery -- --record。把 runId 给我，再用 npm run delivery:inspect -- 加这个编号查回原摘要。不要部署。',
        'Review the version and snapshot in shop. If verified, run npm run delivery -- --record. Share the runId and retrieve the original summary with npm run delivery:inspect -- followed by the ID. Do not deploy.'),
      difference: tr('直接聊可以自己设计记录格式和查找方式。Elpis 模板已有按编号保存和复查的命令。它记录的是交付检查摘要，不能查到网页上每个用户的操作。',
        'Codex could build its own storage and lookup. The starter includes both commands. They save delivery summaries, not a log of every web request.'),
      check: tr('两次编号要一致。原版模板应看到 history=true、reads=1、writes=0。改过分店就以实际报告为准。核对版本，别把这份记录当作生产日志。',
        'Match both IDs. In the original starter expect history=true, reads=1, writes=0. After store changes inspect actual counts. Check the version. This is not a production log.'),
      help: tr('在 shop 先用 ./node_modules/.bin/elpis capability snapshot 看候选并核对源码。仅首次确认无误后保存为 elpis.impact.json，执行 capability snapshot --check。遇到差异先停下解释，不覆盖已有基线。记录成功后按原 runId 查回。',
        'In shop inspect ./node_modules/.bin/elpis capability snapshot against the source. Save only a verified first baseline to elpis.impact.json and run capability snapshot --check. Stop on drift without overwriting a baseline. Inspect by the original runId.'),
      doc: 'guide/codex-3.1'
    },
    9: {
      label: tr('准备给店员试用', 'Plan a pilot'),
      title: tr('能把这个网址发给店员了吗？', 'Can the clerk open this link on a phone?'),
      action: tr('选做。先确认手机能不能访问、身份是否真实。这里只列清单，保留本机练习环境。',
        'Optional. Check access and identity before sharing. Keep this exercise local and make a checklist only.'),
      plain: tr('店员想用自己的手机查库存。检查这个项目还缺什么，把能验证的和没测过的分开。不要部署，不要对外开放。',
        'A clerk wants to check stock from a phone. List what is missing and separate verified facts from untested items. Do not deploy or expose the service.'),
      elpis: tr('对照 shop 里已有的权限测试和交付记录，检查店员用手机查库存还缺什么。标明哪些只用模拟数据测过。不要部署，不要对外开放。',
        'Review shop access tests and any delivery records. List what remains before a clerk can use a phone. Flag mock-only checks. Do not deploy or expose the service.'),
      difference: tr('两种做法都要检查网络、登录和数据。Elpis 的记录能说明本机测过什么，无法证明手机能访问，也没有替你完成上线。',
        'Both approaches require network, identity and data checks. Elpis records can document local checks. They do not prove phone access or deploy the app.'),
      check: tr('清单要说明为什么手机打不开电脑的 localhost 本机地址，并列出 HTTPS、真实登录、门店隔离、备份、版本和回退方式。没有记录就写未验证。',
        'Explain why the computer’s localhost URL fails on a phone. Cover HTTPS, real sign-in, store isolation, backups, version and rollback. Mark missing evidence unverified.'),
      help: tr('只检查现有文件，区分模拟账号与真实登录。给出一份以后在获准测试环境中验证的步骤。不部署、不改网络、不索取密钥。',
        'Review existing files only. Distinguish mock roles from real sign-in. List future checks in an approved environment. Do not deploy, change network settings or request secrets.'),
      doc: 'guide/ai-maintenance'
    }
  };
}

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const number = i => String(i + 1).padStart(2, '0');

function demo(tr) {
  return `<section class="order" aria-label="${tr('试算示例','Order example')}">
    <div class="product">
      <svg viewBox="0 0 76 76" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="steel" x1="0" x2="0.2" y2="1"><stop stop-color="#edf5ff"/><stop offset=".58" stop-color="#9dbfe9"/><stop offset=".62" stop-color="#7392bd"/><stop offset="1" stop-color="#48648e"/></linearGradient>
          <linearGradient id="wood"><stop stop-color="#ac582c"/><stop offset=".38" stop-color="#ffc17d"/><stop offset=".76" stop-color="#e69254"/><stop offset="1" stop-color="#ae5c38"/></linearGradient>
        </defs>
        <g transform="rotate(38 38 38)">
          <rect x="33" y="18" width="10" height="56" rx="3" fill="url(#wood)"/>
          <path d="M33 21h10v9l-10 2Z" fill="#742d21" opacity=".45"/>
          <path d="M13 9h10l2 3h4l3-3h12Q60 9 67 25L54 19l5 6q-8-5-15-4v5H31v-6h-6l-2 3H13Z" fill="url(#steel)"/>
          <rect x="10" y="7" width="7" height="18" rx="2" fill="url(#steel)"/>
          <path d="M34 12h8m-5 26v24" stroke="#fff" stroke-linecap="round" opacity=".42"/>
        </g>
      </svg>
      <div>${tr('A1 羊角锤','A1 · Hammer')}<strong>${tr('库存 7 把','7 in stock')}</strong></div>
    </div>
    <div class="quantity">${tr('顾客要买','Requested')}
      <div><button type="button" data-adjust="-1" aria-label="${tr('少买一把','One less')}">−</button><b>10</b><button type="button" data-adjust="1" aria-label="${tr('多买一把','One more')}">+</button></div>
    </div>
    <div class="result">${tr('试算结果','Preview')}<output aria-live="polite">${tr('还差 3 把','Short by 3')}</output></div>
  </section>`;
}

function exercise(s, root, tr) {
  if (!s.lab) return '';
  const {heading, choices} = s.lab;
  return `<section class="shop-lab" aria-label="${heading}">
    <div class="lab-title">${heading} <span>${tr('离线结果回放','Offline results')}</span></div>
    <div class="lab-pick" hidden>${choices.map(([label]) => `<button type="button">${label}</button>`).join('')}</div>
    <div class="lab-results" aria-live="polite">${choices.map(([label,summary,value]) =>
      `<div><span>${label} · </span>${summary} <code>${value}</code></div>`).join('')}</div>
${s.id === 'scope' ? `<p><a href="${root}site/shop-audit.txt" target="_blank" rel="noopener noreferrer">${tr('查看实验源码','View lab source')} ↗</a>
      ${tr('完成第 1 步就能复跑。若 Codex 无法联网，把源码作为纯文本发给它。','After step 1 send the blue prompt. If Codex is offline, paste the source as text.')}</p>` : ''}
  </section>`;
}

export function shop({tr, guide, root}, icon) {
  const byId = {...lessons(tr), ...cases(tr)};
  const chapters = [
    [tr('做出查货页','Build the page'), ['1','2','3','4']],
    [tr('接入 AI 店员','Add an AI clerk'), ['agent','5','vendor','6']],
    [tr('用 Codex 接手维护','Maintain with Codex'), ['7','slow','scope','8']],
    [tr('上线前演练','Rehearse a release'), ['infra','deploy','9']]
  ];
  const steps = chapters.flatMap(([group,ids]) => ids.map((id,index) => ({
    ...byId[id], id, group, start:index===0, progress:group+'  '+(index+1)+' / '+ids.length
  })));

  const copy = (text, label) => `<p>${escape(text)}</p>
    <button type="button" data-clip hidden>${icon('copy')}${label}</button><span role="status"></span>`;
  const article = (s,i) => `<article id="how-to-${s.id}" data-progress="${s.progress}" aria-labelledby="title-${i}">
    <h2 id="title-${i}">${s.title}</h2>
    <p class="shop-action">${s.action}</p>
${exercise(s, root, tr)}
    <div class="shop-prompts" data-compare>
      <section class="shop-plain">
        <h3>${tr('直接和 Codex 聊','Codex alone')}</h3>
        ${copy(s.plain, tr('复制普通说法','Copy prompt'))}
      </section>
      <section class="shop-elpis">
        <h3><img src="${root}assets/favicon.svg" width="20" height="20" alt="">${tr('用 Elpis 跟做','Codex with Elpis')}</h3>
        ${copy(s.elpis, tr('复制给 Codex','Copy for Codex'))}
      </section>
    </div>
    <div class="shop-difference"><strong>${tr('差别在哪','What changes')}</strong><p>${escape(s.difference)}</p></div>
    <div class="shop-check"><strong>${icon('tick')}${tr('你来验证','Try it')}</strong><p>${escape(s.check)}</p></div>
${s.id === '7' ? `<details class="shop-skills"><summary>${tr('可选 · 给编程用的 Codex 安装四个 Skill','Optional · Install the four Codex Skills')}</summary>
      <p>${tr('先在 shop 预览 node node_modules/@fsiaonma/elpis/starter/skills.cjs，核对目标后再加 --write。重开项目对话。开发用 $elpis-dev，查慢请求用 $elpis-observe，核权限用 $elpis-security，验修复用 $elpis-eval。它们只帮助 Codex 工作，不给店里的 AI 增加权限。','In shop preview node node_modules/@fsiaonma/elpis/starter/skills.cjs and review before adding --write. Reopen the project chat. Use $elpis-dev to develop, $elpis-observe to diagnose, $elpis-security to review access and $elpis-eval to verify fixes. These guide Codex without granting the in-app assistant new access.')}</p>
      <a href="${guide}#guide/assistant.md">${tr('查看安装说明','Setup guide')} ↗</a></details>` : ''}
    <details class="shop-help">
      <summary>${tr('卡住了？把这段补充发给 Codex','Stuck? Send this follow-up to Codex')}</summary>
      ${copy(s.help, tr('复制补充说明','Copy follow-up'))}
      ${s.doc ? `<a href="${guide}#${s.doc}.md">${tr('看相关文档','Read the docs')} ↗</a>` : `<small>${s.source}</small>`}
    </details>
  </article>`;
  return `<main class="wrap shop" id="how-to">
  <div class="shop-intro">
    <div>
      <small>ELPIS 3.1 <i></i> ${tr('本机练习 · 模拟数据','LOCAL TUTORIAL · SAMPLE DATA')}</small>
      <h1>${tr('给店员做个查库存的网页','Build a stock checker')}</h1>
      <p>${tr('顾客要买 10 把锤子，店里只有 7 把。让店员一查就知道还差几把。','A customer wants 10 hammers. The shop has 7. Help the clerk check the shortage.')}</p>
    </div>
    ${demo(tr)}
  </div>
  <div class="shop-body">
    <nav class="shop-steps" aria-label="${tr('课程目录','Lessons')}">
      ${steps.map((step,i) => `${step.start ? '<h2>'+step.group+'</h2>' : ''}
      <a href="#how-to-${step.id}"><span>${number(i)}</span>${step.label}</a>`).join('\n')}
    </nav>
    <div class="lesson-pane">
      <div class="shop-controls" hidden>
        <span class="shop-progress" aria-live="polite"></span>
        <a class="shop-shortcut" href="#how-to-scope">${tr('重点实验 · 两次都答 7，哪次错了？','Try this · Both say 7. Which is wrong?')} ${icon('arrow')}</a>
        <select aria-label="${tr('选择步骤','Choose a lesson')}">
          ${steps.map((step,i) => `${step.start ? (i?'</optgroup>':'')+'<optgroup label="'+step.group+'">' : ''}<option value="${i}">${number(i)}  ${step.label}</option>`).join('')}
          </optgroup>
        </select>
        <button type="button" data-move="-1">${icon('right')}${tr('上一步','Back')}</button>
        <button type="button" data-move="1">${tr('下一步','Next')}${icon('right')}</button>
      </div>
      <div class="shop-content" id="compare" tabindex="0" aria-label="${tr('本步内容','Lesson content')}">
        ${steps.map(article).join('\n')}
      </div>
    </div>
  </div>
</main>`;
}
