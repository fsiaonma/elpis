import { cases } from './shop-cases.mjs';

const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const number = i => String(i+1).padStart(2,'0');

// Local substitutions only. The clipboard reads the visible paragraph in both modes.
const own = pattern => pattern ? ` data-own="${escape(pattern)}"` : '';
function projectEditor(t) {
  return `<button class="project-switch" data-project hidden type="button" aria-haspopup="dialog">
    <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 8a3 3 0 0 1 3-3h7l4 4h10a2 2 0 0 1 2 2v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" fill="#4871c4"/><path d="M3 12h26v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" fill="#a1cbff"/><path d="M16 15v8m-4-4h8" stroke="#183565" stroke-width="2"/></svg>
    <span><strong${own(t('修改我的项目','Edit my project'))}>${t('换成我的项目','Use my own idea')}</strong>${t('按你的需求改写步骤','Adapt the steps to your needs')}</span>
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m7 4 6 6-6 6" stroke="currentColor" stroke-width="2"/></svg>
  </button>
  <dialog class="project-dialog" aria-labelledby="project-heading">
    <form>
      <h2 id="project-heading">${t('你想做什么？','What are you building?')}</h2>
      <p>${t('写一个小功能就够了。内容只在当前页面替换，不会提交给 Codex。请勿填写真实用户信息。','Start with one small feature. Edits stay on this page and are not sent to Codex. Leave out private data.')}</p>
      <label>${t('第一版能做什么','What should the first version do?')}
        <textarea name="idea" rows="2" required maxlength="160" placeholder="${t('例：做个设备借用网页，能借出、归还和查记录','Build an equipment checkout page with returns and history')}"></textarea>
      </label>
      <label>${t('权限规则（可改）','Access rule')}
        <input name="rule" required maxlength="120" value="${t('每个人只能看自己的记录','Users can see only their own records')}">
      </label>
      <label>${t('下次迭代（可改）','Next change')}
        <input name="change" required maxlength="120" value="${t('增加导出功能','Add an export feature')}">
      </label>
      <div>
        <button type="button" data-example>${t('恢复报修案例','Use repair example')}</button>
        <button type="button" data-dismiss>${t('取消','Cancel')}</button>
        <button type="submit">${t('生成我的步骤','Apply to steps')}</button>
      </div>
    </form>
  </dialog>`;
}

function adapt(t) {
  return {
    1:{title:t('从一个能用的功能开始','Start with one working feature'),
      difference:t('直接聊由 Codex 自选技术栈。指定 Elpis 后，检查项目是否真的调用框架。你的页面、存储和业务逻辑仍要从零写。','Codex alone chooses its stack. With Elpis, check actual framework calls. Both paths still need the page, storage and logic.'),
      plain:t('从空目录开始，{idea}。本机跑起来。','{idea}. Build it from scratch and run it locally.'),
      check:t('亲自试一次刚才提出的功能。刷新结果，确认后端实际处理了请求。','Try the feature you requested. Reload and verify the server processed it.')},
    2:{title:t('先验证权限规则','Test the access rule'),
      difference:t('两个项目都必须实现你刚写的权限规则。Elpis 不会自动推断你的用户能看哪些数据。','Both projects must implement the rule you provided. Elpis cannot infer who may read the data.'),
      action:t('先用模拟数据和两个不同身份。','Use sample data and two distinct identities.'),
      plain:t('用模拟账号实现这个规则，直接调接口验证。{rule}。','Use mock accounts and test this rule directly through the API. {rule}.'),
      check:t('分别试一次允许和拒绝的操作。检查响应内容和实际数据变化。','Try an allowed and a denied action. Check both the response and the underlying data.'),
      help:t('绕过页面按钮，直接测接口的拒绝用例。','Test the denied request directly through the API.')},
    rules:{difference:t('直接聊可以写项目说明和测试。Elpis 还提供统一的能力清单与引用检查，需要自己登记并维护。','Codex alone can write notes and tests. Elpis adds a manifest and reference checks. Keep it up to date.'),
      action:t('下一步会换对话，先把规则和用例留在项目里。','Save the rule and tests before switching chats.'),
      plain:t('把刚才的规则、代码位置和测试写进项目，跑一次验证。','Document the rule, code and tests in the project. Run the test.'),
      elpis:t('把刚才的功能登记成 Elpis 能力，关联规则、代码和测试，跑一次验证。','Register that feature as an Elpis capability. Link the rule, code and tests. Verify it.'),
      check:t('打开 elpis.capabilities.json，检查实现和测试引用。确认实际测试跑过。','Inspect the implementation and tests in elpis.capabilities.json. Confirm the tests ran.')},
    handoff:{title:t('新对话能接着改吗？','Can a new chat make the next change?'),
      difference:t('直接聊可以查项目文档和代码。Elpis 能按登记过的能力查入口与测试。如果清单不全，还得手动检查遗漏。','Codex can search notes and code. Elpis can retrieve registered entry points and checks. Missing entries need review.'),
      plain:t('先查影响范围，再{change}。复测原权限。','Identify affected code. {change}. Retest access.'),
      elpis:t('先用 Elpis 查影响范围，再{change}。复测原权限。','Check impact with Elpis. {change}. Retest access.'),
      check:t('新功能按要求工作，老的通过和拒绝用例仍然成立。','Verify the new behavior and both old access cases.')},
    agent:{difference:t('直接聊可以自定义查询和日志。Elpis Agent 提供执行步骤，项目要接好权限和存储。','You can build your own lookup and logging. Elpis Agent supplies execution steps, while the app provides access checks and storage.'),
      title:t('选做 · 增加一个只读助手','Optional · Add a read-only assistant'),
      action:t('业务不需要助手，可以直接去第 7 步。用模拟模型验证，只开放上一步允许的查询。','Skip to step 7 if you do not need an assistant. Use a simulated model with the same access rule.'),
      plain:t('加个离线查询助手，沿用原权限。试一次拒绝，留运行编号。','Add an offline query assistant with the same access rule. Trigger a denial and keep the run ID.'),
      elpis:t('用 Elpis 加个离线查询助手，沿用原权限。试一次拒绝，留运行编号。','Use Elpis for an offline query assistant with the same access rule. Trigger a denial and keep the run ID.'),
      check:t('允许的用户能查，禁止的用户被拒，并能查回拒绝记录。','Check allowed and denied queries. Keep the denied run for inspection.')},
    trace:{difference:t('直接聊依赖你留下的日志。Elpis Trace 有分步记录，但也要事先保存，退出进程可能丢失内存里的记录。','Codex alone depends on existing logs. Elpis Trace supplies steps. Save them before the process exits.'),
      plain:t('查回上次拒绝的记录，哪里拦的？有没有读取受限数据？别重跑。','Find the denied run. Where was it blocked? Was restricted data read? Do not rerun.')},
    host:{}, deploy:{},
    upgrade:{title:t('在测试环境复现一次故障','Reproduce a failure in the lab'),
      plain:t('发 v2，标题加 2.0。让上次的测试查询返回 503，记录请求号和原因，实测一次。','Deploy v2 with 2.0 in the title. Return 503 on the last test lookup. Save its request ID and cause. Test once.'),
      check:t('确认只影响测试请求，保留现场。','Confirm only the test request fails. Save its ID.')},
    incident:{},
    rollback:{plain:t('执行 bash ops.sh rollback v1，核对版本、测试数据和权限。','Run bash ops.sh rollback v1. Verify version, data and access.'),
      check:t('核对第 8 步的发布标识与原测试数据。复测允许、拒绝两种情况。','Check the build from step 8, data and access tests.')}
  };
}

function serverGuide(t, icon) {
  const external=(path, label)=>`<a href="https://cloud.tencent.com/document/product/1207/${path}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  return `<div class="lab-setup">
    <div class="lab-step"><b>1</b><div>
      <h3>${t('买一台练习用的 Linux 服务器','Choose a Linux test server')}</h3>
      <p>${t('以腾讯云轻量应用服务器为例，选择适合你的地域、Ubuntu 24.04 LTS 系统镜像和公网 IPv4。练习建议从 2 核 2 GB 起，先买短周期。付款前核对流量、续费、到期处理和附加服务。','For example, select a Tencent Cloud Lighthouse region, Ubuntu 24.04 LTS system image and public IPv4. Start small, e.g. 2 CPUs and 2 GB RAM, for a short term. Check traffic, renewal, expiry and extras before payment.')}</p>
      ${external('44548/',t('查看购买流程','Purchase guide'))}
    </div></div>
    <div class="lab-step"><b>2</b><div>
      <h3>${t('只让自己的电脑通过 SSH 登录','Limit SSH access to your computer')}</h3>
      <p>${t('在控制台绑定 SSH 公钥，确认登录用户名。防火墙只允许你当前的公网 IP 访问 TCP 22，检查已有放行规则。把私钥保存在本机项目目录之外，权限设为 600。不要贴给 Codex。','Bind your SSH public key and confirm the login user in the console. Restrict TCP 22 to your current public IP and check existing rules. Keep the private key outside the project with mode 600. Do not share it with Codex.')}</p>
      ${external('44573',t('密钥设置','Manage keys'))}　${external('44577/',t('防火墙设置','Firewall rules'))}
    </div></div>
    <div class="lab-step"><b>3</b><div>
      <h3>${t('在项目根目录新建 lab.ssh','Create lab.ssh at the project root')}</h3>
      <p>${t('先把 lab.ssh 加入 .gitignore，禁止上传这个文件。用服务器地址、实际用户名和私钥路径替换下面三项。','Add lab.ssh to .gitignore and exclude it from uploads. Replace the example IP, user and key path.')}</p>
      ${terminal('Host lab\n  HostName 192.0.2.10\n  User ubuntu\n  IdentityFile ~/.ssh/lab_key\n  IdentitiesOnly yes',t,icon,t('复制配置','Copy config'))}
      <p>${t('先用云厂商的网页控制台登录新服务器。在服务器里查看主机的 ED25519 公钥指纹。','Open a console on the new server through your cloud provider. Read the ED25519 host key fingerprint there.')}</p>
      ${terminal('ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub',t,icon)}
      <p>${t('回到自己电脑的项目目录，执行下一条命令。第一次连接时核对密钥类型和 SHA256 指纹，完全一致再输入 yes。不同就停下来检查主机。','Back in your local project, run this command. On first connection, verify the key type and SHA256 fingerprint. Type yes only if both match. Otherwise stop and check the host.')}</p>
      ${terminal('ssh -F lab.ssh lab "hostname && whoami && node -v && npm -v"',t,icon)}
      <p>${t('Elpis 组需要 Node.js 22.13+ 和 npm 9+。缺少时按服务器架构安装','For Elpis, check for Node.js 22.13+ and npm 9+. If missing, install')} <a href="https://nodejs.org/en/download" target="_blank" rel="noopener noreferrer">Node.js ↗</a>${t('，重连后再检查。普通组按项目检查依赖，这次用的是 Python 3。只用 SSH 隧道验收，模拟账号不开放公网。',' for your architecture and reconnect. The baseline needs its own runtime, Python 3 in our test. Use an SSH tunnel. Keep simulated accounts off the public internet.')}</p>
    </div></div>
  </div>`;
}

function terminal(command,t,icon,label=t('复制命令','Copy command')) {
  return `<div class="lab-command"><code>${escape(command)}</code><button type="button" data-clip hidden>${icon('copy')}${label}</button><span role="status"></span></div>`;
}

export function shop({tr:t, root},icon) {
  const parts=[t('从零开发','Build from scratch'),t('换人接手','Handoff'),t('助手与排查','Assistant and trace'),t('服务器上线与回退','Server releases')];
  const steps=cases(t);
  const group=i=>i<2?0:i<4?1:i<6?2:3;
  const custom=adapt(t);
  const copy=(text,pattern,label)=>`<p${own(pattern)}>${escape(text)}</p>
    <button type="button" data-clip hidden>${icon('copy')}${label}</button><span role="status"></span>`;
  const article=(s,i)=>{
    const alt=custom[s.id];
    const single=!s.elpis&&!s.prefix;
    const heading=single?t('两边都发这一句','Same prompt for both'):t('用 Elpis 跟做','Codex with Elpis');
    const elpis=s.prefix?s.prefix+s.plain:s.elpis||s.plain;
    const ownPrompt=s.prefix?s.prefix+alt.plain:alt.elpis||alt.plain;
    return `<article id="how-to-${s.id}" data-progress="${parts[group(i)]}   ·   ${number(i)} / ${number(steps.length-1)}" aria-labelledby="title-${i}">
      <h2 id="title-${i}"${own(alt.title)}>${s.title}</h2>
      <p class="shop-action"${own(alt.action)}>${s.action}</p>
${i===0?`      <div class="shop-kit">${t('新电脑先准备 Codex、Node.js 22.13+ 和 npm 9+，允许联网安装依赖。第 7 步再准备 Linux 服务器。','Prepare Codex, Node.js 22.13+ and npm 9+. Allow package downloads. Prepare a Linux server at step 7.')}</div>`:''}
${s.id==='host'?serverGuide(t,icon):''}
      <div class="shop-prompts${single?' same':''}" data-compare>
${single?'':`        <section class="shop-plain">
          <h3>${t('直接和 Codex 聊','Codex alone')}</h3>
          ${copy(s.plain,alt.plain,t('复制普通说法','Copy prompt'))}
        </section>`}
        <section class="shop-elpis">
          <h3>${single?'':`<img src="${root}assets/favicon.svg" width="20" height="20" alt="">`}${heading}</h3>
          ${copy(elpis,ownPrompt,t('复制给 Codex','Copy for Codex'))}
        </section>
      </div>
${s.command?`      <div class="lab-run"><strong>${t('本机终端','Local terminal')}</strong> ${t('项目脚本由 Codex 生成。核对脚本再授权执行，已经执行过就不用重复。','Review the generated project script first. Skip if Codex already ran it.')}${terminal(s.command,t,icon)}</div>`:''}
${s.id==='deploy'?`      <div class="lab-run" data-tunnel>
        <strong>${t('打开服务器上的网页','Open the deployed page')}</strong>
        <p>${t('填上 Codex 给你的服务器监听端口，在项目根目录另开终端执行下面的命令。保持窗口打开，访问','Enter the server port reported by Codex. Run the command in another terminal at the project root. Keep it open and visit')} <code>http://127.0.0.1:18080/</code>${t('。如果网页有路径，把路径接在后面。用完按 Ctrl+C。',' with your app path if needed. Press Ctrl+C when done.')}</p>
        <label>${t('服务器端口','Server port')} <input type="number" min="1" max="65535" required inputmode="numeric" placeholder="3110"></label>
        <noscript>${t('请把 PORT 替换为实际端口。','Replace PORT with the actual port.')}</noscript>
        ${terminal('ssh -F lab.ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:18080:127.0.0.1:PORT lab',t,icon)}
      </div>`:''}
      <div class="shop-difference"><strong>${t('差别在哪','What changes')}</strong><p${own(alt.difference)}>${s.difference}</p></div>
      <div class="shop-check"><strong>${icon('tick')}${t('你来验证','Try it')}</strong><p${own(alt.check)}>${s.check}</p></div>
${i===0?`      <details class="shop-setup">
        <summary>${t('新电脑还没装好环境？','New computer? Check your setup')}</summary>
        ${copy(t('检查 Node.js 22.13+ 和 npm 9+，缺什么等我确认再装。','Check for Node.js 22.13+ and npm 9+. Wait for my approval before installing anything.'),null,t('复制检查请求','Copy setup check'))}
        <div class="shop-kit">${t('本次实测用 macOS、Node.js 22.22、npm 10 和已登录的 Codex。开发阶段不需要下载仓库、装全局 Elpis 或提供模型密钥。','Tested on macOS with Node.js 22.22, npm 10 and a signed-in Codex. No repository download, global Elpis installation or model key is needed.')}</div>
      </details>`:''}
      <details class="shop-help"><summary>${t('卡住了？再问一句','Stuck? Ask a follow-up')}</summary>
        ${copy(s.help,alt.help,t('复制追问','Copy follow-up'))}
      </details>
      <details class="shop-skills"><summary>${t('报修案例 · 实测与核对方法','Repair example · What to inspect')}</summary>
        <p>${s.evidence}</p>
      </details>
    </article>`;
  };
  return `<main class="wrap shop" id="how-to">
  <div class="shop-intro">
    <div>
      <small>ELPIS 3.1.1 <i></i> ${t('CODEX 实战 · 从空目录开始','CODEX · FROM AN EMPTY FOLDER')}</small>
      <h1${own(t('从空目录做我的项目','Build my own project'))}>${t('从零做一个报修网页','Build a repair app from scratch')}</h1>
      <p${own('{idea}')}>${t('住户报修，只能看自家的单。你和 Codex 从零做出网页，部署到 Linux 服务器，再按请求号查明一次故障，回退到可用版本。','Build a repair app with private tickets. Deploy over SSH, diagnose a failed lookup by request ID and roll back.')}</p>
    </div>
    ${projectEditor(t)}
  </div>
  <div class="shop-body">
    <nav class="shop-steps" aria-label="${t('课程目录','Lessons')}">
      ${steps.map((step,i)=>`${i===0||group(i)!==group(i-1)?'<h2>'+parts[group(i)]+'</h2>':''}
      <a href="#how-to-${step.id}"><span>${number(i)}</span>${step.label}</a>`).join('\n')}
    </nav>
    <div class="lesson-pane">
      <div class="shop-controls" hidden>
        <span class="shop-progress" aria-live="polite"></span>
        <a class="shop-shortcut" href="#how-to-handoff">${t('看换对话实测','See the handoff')} ${icon('arrow')}</a>
        <select aria-label="${t('选择步骤','Choose a lesson')}">
          ${steps.map((s,i)=>`${i===0||group(i)!==group(i-1)?(i?'</optgroup>':'')+'<optgroup label="'+parts[group(i)]+'">':''}<option value="${i}">${number(i)}  ${s.label}</option>`).join('')}
          </optgroup>
        </select>
        <button type="button" data-move="-1">${icon('right')}${t('上一步','Back')}</button>
        <button type="button" data-move="1">${t('下一步','Next')}${icon('right')}</button>
      </div>
      <div class="shop-content" id="compare" tabindex="0" aria-label="${t('本步内容','Lesson content')}">
        ${steps.map(article).join('\n')}
      </div>
    </div>
  </div>
</main>`;
}
