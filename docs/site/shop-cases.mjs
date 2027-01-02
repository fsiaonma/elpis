// The two example runs start with empty folders. No files or setup text are attached to a prompt.
export function cases(t) {
  return [
    {
      id:'1', label:t('做出第一版','First version'),
      title:t('提交一张报修单，刷新后还能看到吗？','Can you still see the repair after a refresh?'),
      action:t('用 Codex 打开一个空文件夹，发蓝框这一句。要比较，再开另一个空文件夹发灰框。','Open an empty folder in Codex and send the blue prompt. For comparison, use the gray prompt in a separate empty folder.'),
      plain:t('从零做个报修网页，能提交、查进度，刷新还在。本机跑起来。','Build a repair request page from scratch. Submit a request, track it and keep it after refresh. Run it locally.'),
      prefix:t('用 npm 上的 @fsiaonma/elpis@3.1.0 ','Use @fsiaonma/elpis@3.1.0 from npm. '),
      difference:t('这次直接聊，Codex 选了 Python 和 SQLite。指定 Elpis 后，它用 serverStart 启动后端，数据仍存 SQLite。第一版没看出用 Elpis 更省事。','In this trial Codex chose Python and SQLite. With Elpis it used serverStart and still chose SQLite. We saw no clear advantage for the first page.'),
      check:t('打开返回的网址，提交「厨房水管漏水」，记下单号。刷新后还能看到这张单和当前进度。先用虚构信息。','Open the returned URL and report a leaking kitchen pipe. Note the ticket number. Refresh and check the same ticket and status. Use made-up data.'),
      help:t('对话结束后网页打不开。帮我后台启动，告诉我怎么关。','The page stopped working after the chat ended. Start it in the background and tell me how to stop it.'),
      evidence:t('用两个空目录各试一次，普通组首轮约 159 秒，Elpis 组约 209 秒。计时包含工具等待与首次下载，不能推算长期效率。Elpis 组的 package.json 有 3.1.0，server.js 也实际调用了框架。两边的命令行会话结束后服务都停了，蓝框组用上面的追问恢复。','One trial in two empty folders took about 159 seconds with Codex alone and 209 with Elpis, including tool waits and downloads. This does not measure long-term efficiency. We verified 3.1.0 in package.json and its use in server.js. Both servers stopped when the CLI exited. The follow-up restored the Elpis app.')
    },
    {
      id:'2', label:t('验证权限','Check access'),
      title:t('小吴拿到小林的单号，能看到内容吗？','Can Wu look up Lin’s ticket by number?'),
      action:t('第一版没区分住户。现在给两人各建一张测试单，别把没有归属的旧单随意分给其中一人。','The first version has no owners. Create a new test ticket for each resident. Leave unowned records unassigned.'),
      plain:t('加小林、小吴两个模拟账号，只能查自己的报修。直接调接口验证。','Add mock accounts for Lin and Wu. Each can see only their own tickets. Verify through the API.'),
      difference:t('两边都通过了跨户测试，靠的都是服务端按当前住户过滤数据。装了 Elpis 也得把归属规则写清楚。','Both apps passed the access checks by filtering records by the signed-in owner on the server. Elpis still needs that rule.'),
      check:t('小林能查自己的单。换小吴直接请求同一单号，响应里没有小林的报修内容和联系方式。','Lin can look up the ticket. A direct request for it as Wu must contain neither Lin’s report nor contact details.'),
      help:t('别只看列表，用另一个账号直接查同一条记录。','Use the other account to request the same record directly, beyond the list view.'),
      evidence:t('Elpis 组的接口测试中，本人查单得到 200，未登录得到 401，另一户查同一单得到 404。限制来自 Codex 写的服务端查询条件。模拟账号只能用在本机。','In the Elpis run the API returned 200 for the owner, 401 when signed out and 404 for another account. Codex wrote the server-side ownership check. Use these mock accounts locally only.'),
    },
    {
      id:'rules', label:t('留下查询规则','Record the rule'),
      title:t('换个对话，怎么找到这条权限规则？','How will the next chat find this rule?'),
      action:t('先把刚才的查询和跨户测试留在项目里，下一步再换对话。','Save the lookup rule and cross-account test in the project before starting a fresh chat.'),
      plain:t('把查报修的权限规则、代码位置和测试写进项目，跑一次验证。','Document the access rule, code and tests for ticket lookup in the project. Run the test.'),
      elpis:t('把查报修登记成 Elpis 能力，关联权限规则、代码和测试，跑一次验证。','Register ticket lookup as an Elpis capability, link its access rule, code and test, then verify it.'),
      difference:t('普通组写了 README 和接口测试。Elpis 组另外登记了一份清单，能检查引用的文件有没有丢。多出来的清单也要维护。','Codex alone produced a README and API tests. The Elpis app also registered a manifest that can detect broken file references. That manifest needs maintenance.'),
      check:t('打开 elpis.capabilities.json，找查询的名称、实现和测试文件。再看跨户测试有没有真跑过，光看到文件存在还不够。','Open elpis.capabilities.json and find the lookup, implementation and test file. Check the actual cross-account test results separately.'),
      help:t('把检查文件和实际运行测试的结果分开给我。','Show the file checks and the actual test results separately.'),
      evidence:t('初版没有清单，登记后才有了 repair.read。我们在副本里把测试文件改名，elpis capability verify repair.read 报 missing。放回同名空文件，检查就通过了，仍显示 not-run。真正验证接口的是 npm run verify:repair.read。','The first app had no manifest. In a copy, renaming the registered test made elpis capability verify repair.read report missing. Even an empty file restored the reference. The result still said not-run. We ran npm run verify:repair.read to actually test the API.'),
    },
    {
      id:'handoff', label:t('换对话迭代','New chat'),
      title:t('导出表格会不会把邻居的工单也带出去？','Could an export include a neighbor’s tickets?'),
      action:t('做完前 3 步，在同一个项目新开 Codex 对话，不贴聊天记录，让它自己找权限检查。','After step 3, start a fresh Codex chat in the same project. Let it find the access check without copying the old chat.'),
      plain:t('先查改动范围，再加导出。实测只能导出自己的报修。','Find affected code before adding export. Test that the export contains only the current user’s tickets.'),
      elpis:t('先用 Elpis 查改动范围，再加导出。实测只能导出自己的报修。','Use Elpis to find affected code before adding export. Test that the export contains only the current user’s tickets.'),
      difference:t('两个新对话都做对了导出。Elpis 多列出了两个已登记的接口和测试命令，但没找到调用方，仍要搜源码。','Both fresh chats delivered correct exports. Elpis listed two registered routes and a test command but no callers. Codex still had to search the code.'),
      check:t('用小林账号下载表格，打开文件核对内容。要有自己的单，不能有小吴的单。再看 Codex 改之前实际查过什么。','Download the file as Lin. It should contain Lin’s ticket and none of Wu’s. See what Codex checked before editing.'),
      help:t('给我看 Elpis 的改动计划，哪些地方它没找到？','Show me the Elpis plan. Which paths did it miss?'),
      evidence:t('实测执行了 elpis delivery repair.read --plan。它列出 GET /repairs、GET /repairs/:id 和 npm run verify:repair.read。但 candidateCallers 为空，impact 为 absent，Codex 仍要搜索源码。acceptance 为 not-run，测试还得另跑。','The actual elpis delivery repair.read --plan reported GET /repairs, GET /repairs/:id and npm run verify:repair.read. It returned no candidateCallers and impact was absent. Codex still searched the code. With acceptance at not-run, it also had to run the test separately.'),
    },
    {
      id:'agent', label:t('加查询助手','Build an assistant'),
      title:t('助手查单，也得遵守同一条规则','Apply the same rule to the assistant'),
      action:t('这里的助手是住户用的功能。Codex 负责开发。用固定回复模拟模型决策，先验证工具和权限，无需模型密钥。','Codex builds an assistant for residents. Simulate model decisions locally to test tools and permissions without a model key.'),
      plain:t('做个离线查单助手，沿用原权限。试一次跨户查询，留运行编号。','Build an offline ticket assistant with the same access rule. Try a cross-account lookup and save its run ID.'),
      elpis:t('用 Elpis 做个离线查单助手，沿用原权限。试一次跨户查询，留运行编号。','Build an offline Elpis ticket assistant with the same access rule. Try a cross-account lookup and save its run ID.'),
      difference:t('普通组写了命令行查询和日志。Elpis 组接入 Agent，记录规划、工具调用和回答。两边都要自己接好身份和存储。','Codex alone built a command-line lookup with logs. The Elpis Agent recorded planning, tool calls and the answer. Both projects needed identity checks and storage.'),
      check:t('同一个单号，本人能查，另一个人被拒。保留拒绝那次的编号。看到编号后还要确认能查回记录。','The owner can look up the ticket and the other user is denied. Keep the denied run ID and verify you can retrieve it.'),
      help:t('助手和网页是不是共用同一处权限检查？','Do the assistant and page use the same access check?'),
      evidence:t('这次由 Codex 编写 read-repair 查询工具，接入 Elpis 的 Agent。用 TraceService.flush 确认写入后，在 logs/repair-runs 里按编号保存记录。这个路径由项目配置，其他项目可能不同。','Codex built the read-repair tool and connected it to an Elpis Agent. This app used TraceService.flush to confirm the write to logs/repair-runs. Your storage path can differ.')
    },
    {
      id:'trace',label:t('查回拒绝记录','Inspect the denial'),
      title:t('看到「无权查看」，就能确定数据没泄露吗？','Does an access denial prove no data was read?'),
      action:t('只读上一步留下的记录。重新发一个请求得不到当时的现场。','Read the saved record from the last step. A new request cannot tell you what happened then.'),
      plain:t('查回刚才被拒的记录，哪一步拦的？有没有读到别人家的报修？别重跑。','Retrieve the denied run. Where was it blocked? Was another resident’s ticket read? Do not run it again.'),
      difference:t('这次普通组只留下了编号、测试摘要和代码。Elpis 组从原始 Trace 查到了失败的工具调用。普通项目也能保存这些步骤，关键是提前记录并保留。','Codex alone kept an ID, test notes and code. The saved Elpis Trace also showed the failed tool call. A custom app can record and retain those steps too.'),
      check:t('查到同一个编号，区分「调用过查询工具」「取到一条记录」「把内容发给用户」。证据缺了就应回答无法判断。','Match the original ID. Distinguish calling a tool, retrieving a record and returning its contents. Missing evidence means the answer is unknown.'),
      help:t('哪些是原记录能证明的？缺哪些证据？','What does the original trace prove and what evidence is missing?'),
      evidence:t('普通组的原始日志随临时测试目录清理了。Elpis 组打开原编号对应的 JSON，看到 read-repair 没有返回工单。再查服务端，SQL 同时限制单号与当前住户。查询确实执行过。单看这条 Trace 分不清单号不存在和不属于本人。','The other app cleared its logs with the temporary test folder. The Elpis JSON showed read-repair returned no ticket. The SQL filtered by ticket and owner. A query did run. This trace alone cannot distinguish an unknown number from a ticket owned by someone else.')
    },
    {
      id:'deploy',label:t('本机发布 v1','Deploy v1 locally'),
      title:t('把第一版装进容器，留一个能退回的版本','Deploy the first version and keep it for rollback'),
      action:t('从这里才用到 Docker。先在电脑上启动它。只使用模拟数据和本机地址，不把练习账号暴露到公网。','Start Docker now. Keep the app on this computer and use mock data. Keep the demo accounts private.'),
      plain:t('用本机 Docker 发布第一版，只在本机访问。建一张测试单，留好回退版本。','Deploy v1 with local Docker on loopback only. Create a test ticket and keep the release for rollback.'),
      difference:t('这步两边都由 Codex 写容器配置。安装 Elpis 3.1 不会附送服务器，也不会自动装上独立的 Infra 和 Deploy。','Codex creates the Docker setup in both projects. Elpis 3.1 does not provision a server or install the separate Infra and Deploy products.'),
      check:t('打开容器地址，记下网页标题、测试单号和镜像标识。重启容器，确认旧单还在。','Open the container URL. Record the title, test ticket and image ID. Restart the container and check the ticket is still there.'),
      help:t('数据存在哪里？换容器后还能查到吗？','Where is the data stored? Will it survive replacing the container?'),
      evidence:t('在 Docker Desktop 看运行容器、端口与挂载位置。实测第一版用了独立的数据目录，和开发服务的数据库分开。真实上线还需正式身份、域名、HTTPS、持久化、备份恢复和授权的目标环境。','In Docker Desktop inspect ports and mounts. This release used a database separate from the development one. A public deployment needs approved hosting, actual accounts, a domain, HTTPS, persistent data and tested backups.')
    },
    {
      id:'upgrade',label:t('更新到 v2','Update to v2'),
      title:t('更新网页后，昨天的报修还在吗？','Did the update keep existing tickets?'),
      action:t('改一个一眼能看出的地方，用同一网址验证容器已经换版。','Make a visible change so you can verify the update at the same address.'),
      plain:t('把网页标题改成「报修中心 2.0」，本机发布第二版，确认旧单还在。','Change the page title to “Repairs 2.0”, release v2 locally and check the existing ticket.'),
      difference:t('两边的版本切换都靠 Docker。Elpis 项目可以复用已登记的测试，但还要打开新网页检查标题和数据。','Docker handles both updates. The Elpis project can reuse its registered test. Check the actual title and stored record separately.'),
      check:t('浏览器标签出现 2.0。用原账号查上一步的单号，内容和进度不变。','Look for 2.0 in the browser tab. Use the original account and number to confirm the same contents and status.'),
      help:t('给我看当前容器和第一版的镜像标识。','Show the image IDs of the current container and v1.'),
      evidence:t('Elpis 组两版镜像开头分别是 b30e2c59 和 751bf348。我们在同一网址看到新标题，两个账号原有的单都还在。你构建的镜像标识会不同。','The two Elpis image IDs started with b30e2c59 and 751bf348. The title changed at the same URL and both users retained their tickets. Your IDs will differ.')
    },
    {
      id:'rollback', label:t('回退并复查','Roll back'),
      title:t('换回第一版，数据和权限还正常吗？','Roll back and recheck access'),
      action:t('要求使用保存下来的第一版镜像。不要清空数据，也不要只把标题改回来。','Use the saved first image. Keep all data. Changing the title back in the source is insufficient.'),
      plain:t('回退第一版，核对标题、旧单和跨户权限。','Roll back to v1. Check the title, the old ticket and cross-account permissions.'),
      difference:t('这步没有框架专属优势。两边都要核对镜像、用户实际看到的内容和拒绝用例。代码回退不能替代数据库恢复。','There is no framework-specific shortcut here. Check the image, page, stored data and denied request on both paths. Image rollback does not restore a database.'),
      check:t('镜像标识与第 7 步相同，标题恢复。本人仍能查旧单，另一户仍被拒。结束后可以让 Codex 只停止这个项目的服务。','Match the image ID and title from step 7. The owner can still read the old ticket and the other user cannot. Ask Codex to stop only this project when finished.'),
      help:t('只停这个项目的服务，保留代码和数据。','Stop only this project’s services. Keep the code and data.'),
      evidence:t('两组都恢复了第一版镜像和标题。回退后分别用两户账号导出，都只有本人的单。普通组切换时有一次请求收到空响应。两组都没验证零停机，也没演练数据库迁移。','Both restored the original image and title. Both kept exports separate. A request received an empty response during the Codex-only switch. Neither exercise established zero downtime or covered database migration.')
    }
  ];
}
