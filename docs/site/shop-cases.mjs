// Stable fragments keep old bookmarks meaningful as the course grows.
// The choices below replay the published exercise results. No service is contacted.
export function cases(tr) {
  return {
    agent: {
      label: tr('让 AI 也能查货','Ask the assistant'),
      title: tr('店员说「查 A1」，AI 能跟网页查同一份库存吗？','Can chat use the same lookup as the page?'),
      action: tr('接着第 3 步做。给网页加一个提问框。这里只练习两句固定问法，不需要模型密钥。',
        'Continue from step 3. Add a question box. Use two scripted inputs with a local model, no API key.'),
      plain: tr('给查货页加一个提问框。输入「查 A1」要从后台查出 7 把，输入「改库存」要拒绝。访客用提问框也不能查。请展示每次请求经过了哪些函数。',
        'Add a question box. “Look up A1” should fetch 7 from the server. Reject “Change stock”. Block visitors in chat too. Show each request path.'),
      elpis: tr('沿用 shop 的模拟模型和 read-stock，给网页接上 Elpis Agent。问「查 A1」时走和网页相同的 stock.invoke，用 Guardrail 拦住「改库存」。访客不能查。把三次调用过程列给我。',
        'Connect the page to an Elpis Agent using the shop mock model and read-stock. Route “Look up A1” through the same stock.invoke. Block “Change stock” with a Guardrail and deny visitors. Show all three calls.'),
      difference: tr('直接聊也能共用函数。Elpis 已有模型请求工具、执行 Skill、把结果送回模型的流程。输入拦截和店员身份检查是两道关，身份仍由你的后台提供。',
        'Codex can share a function. Elpis supplies the model → Skill → model loop. Input checks and access checks are separate. Your server still provides identity.'),
      check: tr('店员点按钮和用提问框各读一次，均返回 7。访客读取 0 次。「改库存」应在调用模型前被拦，检查两项计数都为 0。',
        'Staff get 7 with one read per route. Visitors get zero reads. For “Change stock”, verify zero model calls and zero reads.'),
      help: tr('先看 agent.js 的一次性 Job，另接本机入口，不要把 npm start 当常驻网页。固定模型只负责发起 read-stock 并照读结果。用 ai.guardrail.blockedKeywords 检查输入。若使用内置 HTTP，请实现 ai.access 的身份、动作授权和回答过滤。分别测工具请求和实际读取。',
        'Read the one-off job in agent.js and add a separate local endpoint. Have the mock model request read-stock and repeat its result. Configure ai.guardrail.blockedKeywords. For built-in HTTP, implement ai.access identity, authorization and output filtering. Measure tool requests separately from data reads.'),
      doc: 'ai/guardrail'
    },
    vendor: {
      label: tr('问清补货日期','Restock date'),
      title: tr('还差 3 把，能承诺明天到货吗？','Can we promise the other 3 tomorrow?'),
      action: tr('接着「让 AI 也能查货」做。模拟一个供应商，只提供预计到货日。分别试正常响应和断开连接。',
        'Extend the assistant with a mock supplier that returns an estimated arrival date. Test a normal reply and a disconnect.'),
      plain: tr('顾客要 10 把。让店员先查自家库存，再找采购问缺的 3 把何时到。采购只能查预计到货日。模拟供应商说明天到和联系不上两种情况。不能下单或把预计说成保证。',
        'A customer wants 10. Check stock and ask purchasing when the missing 3 might arrive. Allow read-only estimates. Simulate “tomorrow” and no response. Never order or promise a date.'),
      elpis: tr('用 invoke_agent 把缺 3 把的询问交给采购 Agent。只有采购能用本机模拟的 MCP 到货查询工具。试一次预计明天到，再断开模拟供应商重试。给我看调用链，不下单。',
        'Use invoke_agent to delegate the missing 3 to a purchasing Agent. Only purchasing may call a local mock MCP arrival tool. Try an estimate of tomorrow, then disconnect the mock supplier. Show the call chain. Place no orders.'),
      difference: tr('单个接口直接调用更短。这里特意分两种职责，Elpis 提供任务委派、MCP 工具接入和子运行记录。谁可以委派、谁能查供应商仍需自己授权。',
        'One direct API call would be shorter. With separate roles, Elpis offers delegation, MCP integration and child runs. You still define who can delegate and use the tool.'),
      check: tr('正常时能区分「现有 7 把」和「另 3 把预计明天到」。断开后只说到货日未知。查看父子记录，店员不能直接调采购工具，访客不能借委派查货。',
        'Separate “7 on hand” from “3 expected tomorrow”. On disconnect the date is unknown. Check parent and child runs, direct tool denial and blocked visitor delegation.'),
      help: tr('只用本地 stdio 测试服务，声明一个只读工具。核对 ai.mcp、Agent 的 tools 白名单、invoke_agent 的委派权限和子运行授权。拿不到子记录就标明缺失，别用父级回答推断已调用供应商。',
        'Use a local stdio fixture with one read-only tool. Check ai.mcp, tools allowlists, invoke_agent delegation and child authorization. Report missing child records instead of inferring supplier access from the final text.'),
      doc: 'ai/multi-agent'
    },
    slow: {
      label: tr('定位一次慢查询','Locate a slowdown'),
      title: tr('店员等了很久，慢在模型还是查库存？','Is the model slow or the lookup?'),
      action: tr('在本机助手里做两次可控实验。一次让模拟模型慢半秒，一次让查货慢半秒。店员看到的最终答案一样。',
        'Use the local assistant. In separate tests delay the model or the stock lookup by half a second. Keep the replies identical.'),
      plain: tr('给查货助手做两次慢请求实验，分别让模型或查货多等 500 毫秒。给每次请求编号并分段计时。仅根据记录判断慢在哪，不要改正常页面。',
        'Run two slow requests with a 500 ms delay in either the model or the lookup. Assign IDs, time each stage and diagnose from records. Leave the normal page alone.'),
      elpis: tr('在本机测试副本里，分别让模拟模型或 read-stock 多等 500 毫秒。用 $elpis-observe 按两个 runId 查 Trace，列出模型和工具的耗时与证据。如果没有这个 Skill，就按项目文档手动核对。',
        'In local tests add 500 ms to the mock model or read-stock separately. Use $elpis-observe with both runIds to inspect Trace and report model and tool timings. If the Skill is unavailable, use project docs.'),
      difference: tr('直接聊可以补计时日志。Elpis 已给应用内助手的每次运行编号并记录步骤。Codex 的排查 Skill 帮你找证据。没有记录的数据库、排队和网络耗时仍需自己测。',
        'Codex can add timers. Elpis already records agent steps by run ID. The Codex Skill helps investigate. Missing database, queue and network timings still need instrumentation.'),
      check: tr('在 Codex 输出中按编号核对两行。一次模型阶段明显变慢，另一次只有工具阶段明显变慢。若只有总耗时，正确结论是暂时无法定位。',
        'Check both rows by ID. The model should slow down in one run, the tool in the other. Total time alone is insufficient.'),
      help: tr('在服务端按 runId 先用 TraceService.flush 确认保存，再 load。模板退出前会清理临时记录。核对步骤耗时，缺少分段时只在测试代码补计时。若接了 SSE，用浏览器网络面板看事件摘要。只给脱敏结论，不把完整 Trace 发给浏览器或 Codex。',
        'On the server check TraceService.flush before load by runId, before the starter removes its temporary records. Inspect timings and add test timers for missing spans. If SSE is connected, inspect event summaries in the browser network panel. Share only redacted findings.'),
      doc: 'guide/observe'
    },
    scope: {
      label: tr('答对了却用错身份','Wrong caller'),
      title: tr('两次都答 7，哪一次用了别人的身份？','Both say 7. Which used the wrong identity?'),
      action: tr('小林是 1 号店员，小吴是 2 号。两人都能查北仓。小林发起的查询，后台却有一次用成了小吴的账号。',
        'Lin is clerk 1 and Wu is clerk 2. Both can read North. Lin made both requests, but the server used Wu’s account once.'),
      plain: tr('两次都查到 7，把回答当成测试就会漏掉串号。按小林的订单写个回归测试，在真正查货时记下用了谁的身份。再去掉一条记录，看看还能不能判断。',
        'Both replies say 7. Write a regression test for Lin’s request. Record the actual caller at the read. Then remove one record and check if the result can still be verified.'),
      elpis: tr('请读 https://fsiaonma.github.io/elpis/site/shop-audit.txt 。审查后只在 shop 用模拟数据复跑，保存为 shop-audit.cjs，不覆盖已有文件。按 runId 对照回答、身份和 compareCapabilityRuns 的判定。',
        'Review https://fsiaonma.github.io/elpis/site/shop-audit.txt before use. Save as shop-audit.cjs in shop without overwriting. Run locally with fixtures only. Compare replies, callers and compareCapabilityRuns verdicts by runId.'),
      difference: tr('直接聊也能自己写断言。Elpis 能把一次运行的反馈、审核过的预期、工具结果和实际读取记录放在一起比较。身份由业务代码在读数据时记下，框架不能从答案猜出来。',
        'Codex can write assertions. Elpis compares feedback, a reviewed expectation, tool results and actual reads. Your code records the caller at the read. The answer alone cannot reveal it.'),
      check: tr('看终端表格。两次回答相同，用 2 号身份的那次是 scope-mismatch，1 号通过。去掉第一条取数记录后是 incomparable。示例使用模拟模型和模拟审核。',
        'Inspect the terminal table. Same reply, scope-mismatch for clerk 2 and passed for clerk 1. Removing the first read gives incomparable. Both model and review are simulated.'),
      help: tr('先完成第 1 步。在安装了 @fsiaonma/elpis@3.1.0 的 shop 目录运行 node shop-audit.cjs，脚本使用包内原始库存样例，不检查我后来改写的页面。核对 onRead 记录、Trace 和独立写下的 rule。可用 $elpis-eval 复验。不要用实际结果改写预期。',
        'Complete step 1. Run node shop-audit.cjs inside shop with @fsiaonma/elpis@3.1.0 installed. The script exercises the bundled example, not the edited web app. Check onRead, Trace and the independent rule. Use $elpis-eval if available. Never derive the expectation from the result.'),
      doc:'guide/eval',
      lab: {
        heading: tr('对比两次查询和一次缺记录的复查','Compare the two runs and a missing record'),
        choices: [
          [tr('修复前','Before'), tr('回答 7 · 实际是 2 号 · 应为 1 号','Reply 7 · Clerk 2 instead of 1'), 'scope-mismatch'],
          [tr('修复后','After'), tr('回答 7 · 实际是 1 号 · 与订单一致','Reply 7 · Clerk 1 matches the order'), 'passed'],
          [tr('少一条记录','Missing read'), tr('无法确认第一次是谁查的','First reader unknown'), 'incomparable']
        ]
      }
    },
    infra: {
      label: tr('检查更新余量','Check capacity'),
      title: tr('平时能跑，为什么一更新就卡住？','Why can a running service get stuck during an update?'),
      action: tr('假设查货服务平时跑两份。为了不停业，旧版退出前要先启动一份新版。试着给它两个或三个位置。这里只看合成样例。',
        'Imagine two copies of the stock service. Start a new copy before removing an old one. Compare two or three slots using a synthetic example.'),
      plain: tr('查货服务平时跑两份，更新时要多跑一份。假设 CPU 和内存都够，服务器分别有两个和三个位置，算算哪种能更新。只做离线分析。',
        'We run two copies and need one extra during updates. Assume enough CPU and memory. Compare two and three slots. Analyze offline only.'),
      elpis: tr('帮我读 Elpis Infra 的离线报告。两格时 steadyFits=true、rolloutFits=false、podSlots 缺 1，三格时两项都为 true。解释哪种情况该暂停更新。不要连接服务器或购买资源。',
        'Interpret this offline Elpis Infra report. Two slots give steadyFits=true, rolloutFits=false and podSlots short by 1. Three give both true. When should we pause? No connections or purchases.'),
      difference: tr('这笔账口算就行。独立工具 Elpis Infra 可以用同一份服务描述反复检查副本、CPU、内存和配额，指出缺口。这里给 Codex 的是已算好的样例，复制消息不会运行工具。',
        'This arithmetic is easy. The separate Infra tool checks replicas, CPU, memory and quotas against a service description. This prompt interprets existing output and does not run Infra.'),
      check: tr('切到两个位置，平时能跑，更新少一个位置。切到三个才够。只说明样例预算足够，真实服务器健康和性能仍未验证。',
        'Two slots support normal operation but miss one update slot. Three fit this budget. Real server health and performance remain unverified.'),
      help: tr('仅当本机已有独立的 Elpis Infra 0.15.0 和配套样例时才复跑。用临时目录设置 ELPIS_INFRA_HOME。在工具副本里把 stateless-budget.json 的 podSlots 分别设为 2 和 3，运行 node dist/cli.js stateless-check --intent contracts/v1/examples/stateless-http.json --observation contracts/v1/examples/stateless-budget.json --json。按 resourceRefs[0] 到 reports 读报告。缺工具就只解读页面结果，标明未运行。',
        'Only rerun with separate Elpis Infra 0.15.0 and its examples. Use temporary ELPIS_INFRA_HOME and a disposable tool copy. Set podSlots in stateless-budget.json to 2 then 3. Run node dist/cli.js stateless-check --intent contracts/v1/examples/stateless-http.json --observation contracts/v1/examples/stateless-budget.json --json. Read reports using resourceRefs[0]. If unavailable, mark unrun.'),
      source: tr('独立工具 · 仅限离线样例','Separate tool · Offline example only'),
      lab: {
        heading: tr('Elpis Infra 0.15.0 · 只改可用位置','Elpis Infra 0.15.0 · Vary available slots'),
        choices: [
          [tr('两个位置','2 slots'),tr('平时够用 · 更新缺 1 个位置','Steady fits · 1 slot short'),'rolloutFits=false'],
          [tr('三个位置','3 slots'),tr('平时和滚动更新都够用','Steady and rollout fit'),'rolloutFits=true']
        ]
      }
    },
    deploy: {
      label: tr('核对店员看到的版本','Verify the release'),
      title: tr('网页能打开，店员看到的就是新版吗？','The page loads. Is it the right release?'),
      action: tr('假设新版修好了串号。后台显示更新成功，店员访问也返回 HTTP 200。现在只换一项，看看他拿到的是哪个版本。',
        'Imagine a release fixed the identity bug. The rollout looks healthy and the clerk gets HTTP 200. Change just the served version.'),
      plain: tr('后台显示新版就绪，店员访问返回 200，但拿到的是旧版。帮我列出要比对的版本、路由和恢复前要确认的事项。只分析，不发布或回退。',
        'The rollout appears healthy and HTTP returns 200, yet staff see an old version. List the versions, routes and recovery checks to compare. Do not publish or roll back.'),
      elpis: tr('帮我解读 Elpis Deploy 的离线复核。rollout、pods、endpoints 和 tls 都通过，但 checks.response=false，店员拿到旧版。为什么不能继续推广？列出复查和回退条件，不执行任何变更。',
        'Interpret the Elpis Deploy offline review. rollout, pods, endpoints and tls pass but checks.response=false and the clerk sees the old version. Explain when to stop, recheck and consider rollback. Make no changes.'),
      difference: tr('直接聊可以列检查表。独立工具 Elpis Deploy 用发布目标逐项比对观测记录，能把「副本就绪」和「用户拿到新版」分开。这里是离线结果，不会自动发版或回退。',
        'Codex can make a checklist. The separate Deploy tool compares observations with intent and distinguishes ready replicas from the version users receive. This offline review performs no release or rollback.'),
      check: tr('切换两种响应。都是 200，旧版的复核退出码是 20，应暂停推广并核实入口。版本一致时是 0。即使通过，也还要实际测试店员和访客查货。',
        'Both responses are 200. A stale version gives exit 20. Stop and check routing. A matching version gives 0. Test the actual staff and visitor journeys separately.'),
      help: tr('只在已有 Elpis Deploy 0.16.0 样例的临时副本中复跑，ELPIS_DEPLOY_HOME 指向临时私有目录。先保留原样，再只把观测的 https.revision 改为 40 个 a。两次运行 node dist/cli.cjs stateless-review --intent contracts/v1/examples/stateless-http.json --evidence contracts/v1/examples/stateless-observation.json --json --details，对比 report.checks。若有 Infra 报告，再核对 intentDigest。没有独立工具就标明未运行。',
        'Only with a temporary copy of Elpis Deploy 0.16.0 examples and a private temporary ELPIS_DEPLOY_HOME, use the original observation then set only https.revision to 40 lowercase a characters. Run node dist/cli.cjs stateless-review --intent contracts/v1/examples/stateless-http.json --evidence contracts/v1/examples/stateless-observation.json --json --details for each. Compare report.checks and the Infra intentDigest if available. Otherwise mark unrun.'),
      source: tr('独立工具 · 仅限离线样例','Separate tool · Offline example only'),
      lab: {
        heading: tr('Elpis Deploy 0.16.0 · 同一个 HTTP 状态','Elpis Deploy 0.16.0 · Same HTTP status'),
        choices: [
          [tr('返回旧版','Old version'),tr('HTTP 200 · 版本不符 · 暂停推广','HTTP 200 · Version mismatch · Hold'),'checks.response=false'],
          [tr('返回新版','New version'),tr('HTTP 200 · 版本相符 · 继续业务验收','HTTP 200 · Match · Test the app'),'checks.response=true']
        ]
      }
    }
  };
}
