import { workflow } from './workflow.mjs';
import { shop } from './shop.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { applications, examples, renderProjectLogo } from './apps.mjs';

// Static markup also serves browsers without JS. Paths are relative for file:// previews.
const icons = {
  close: 'M6 6l12 12M18 6 6 18',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  out: 'M5 19 19 5M6 5h13v13',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  right: 'M9 5l7 7-7 7',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 4v16l12-8z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  tick: 'M4 12l5 5L20 6',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
const github = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61a3.18 3.18 0 0 0-1.33-1.76c-1.09-.74.08-.73.08-.73a2.52 2.52 0 0 1 1.84 1.24 2.56 2.56 0 0 0 3.5 1 2.56 2.56 0 0 1 .76-1.61c-2.67-.3-5.47-1.33-5.47-5.93a4.64 4.64 0 0 1 1.24-3.22 4.3 4.3 0 0 1 .12-3.18s1.01-.32 3.3 1.23a11.38 11.38 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23a4.3 4.3 0 0 1 .12 3.18 4.64 4.64 0 0 1 1.24 3.22c0 4.61-2.81 5.62-5.48 5.92a2.87 2.87 0 0 1 .82 2.23v3.3c0 .32.22.7.83.58A12 12 0 0 0 12 .5Z"/></svg>';
const repo = 'https://github.com/fsiaonma/elpis';

const external = 'target="_blank" rel="noopener noreferrer"';

function header({en, root, guide, gallery, home, full, tr, reader, tutorial}) {
  const current = condition => condition ? ' aria-current="page"' : '';
  const other = tutorial ? 'tutorial/' : full ? 'applications/' : '';
  const language = en ? root + other : root + 'en/' + (reader ? '' : other || 'home/');
  return `<header class="site-nav wrap">
  <a class="wordmark" href="${home}"><img src="${root}assets/favicon.svg" alt="" width="34" height="34">Elpis</a>
  <nav aria-label="${tr('主导航','Main')}">
    <a${current(!full && !reader && !tutorial)} href="${home}">${tr('首页','Home')}</a>
    <a${current(tutorial)} href="${root}${en ? 'en/' : ''}tutorial/index.html">${tr('教程','Tutorial')}</a>
    <a${current(reader)} href="${guide}#index.md">${tr('文档','Docs')}</a>
    <a${current(full)} href="${gallery}">Applications</a>
  </nav>
  <div class="site-tools">
    <a${reader && en ? ' id="language"' : ''} href="${language}index.html" lang="${tr('en','zh-CN')}" aria-label="${tr('English','Simplified Chinese')}">${icon('globe')} ${tr('EN','ZH')}</a>
    <a href="${repo}" aria-label="GitHub" ${external}>${github} <span>GitHub</span>${icon('out')}</a>
  </div>
</header>`;
}

function request(task, label, text, tr) {
  return `<div class="command request" ${task ? 'data-task="'+task+'"' : 'data-skill'}>
    <code>${text}</code>
    <button type="button" data-clip hidden aria-label="${tr('复制需求','Copy prompt')} · ${label}">${icon('copy')}${icon('tick')}</button>
    <span role="status"></span>
  </div>`;
}

function scenarios({guide, tr}) {
  const tasks = [
    ['staff', tr('新建员工管理系统','Build an employee directory'), tr('空目录','Empty folder'),
      tr("请使用 Elpis（@fsiaonma/elpis）帮我开发一个员工管理系统，支持员工增删改查、部门管理和权限控制。", "Use Elpis (@fsiaonma/elpis) to build an employee directory with create, read, update and delete operations, departments and access control."),
      tr('新增员工并刷新，调岗后确认只读账号无法删除。','Add an employee, refresh and transfer them. Check that a read-only user can’t delete them.')],
    ['resume', tr('新建简历分析应用','Build a résumé analyzer'), tr('空目录','Empty folder'),
      tr("请使用 Elpis（@fsiaonma/elpis）帮我开发一个 AI 简历分析系统，支持上传、信息提取、职位匹配和对话。只用合成简历和本地模拟模型，不读取密钥或调用云端服务。", "Use Elpis (@fsiaonma/elpis) to build a résumé analyzer with uploads, text extraction, job matching and chat. Use synthetic résumés and a local mock model. Do not read API keys or call cloud services."),
      tr('上传前端和后端各一份简历。切换职位，核对分数和回答。','Upload frontend and backend résumés. Switch jobs and check the scores and answers.')],
    ['recommend', tr('增加候选人推荐','Rank candidates'), tr('简历项目 · 新会话','Résumé project · New session'),
      tr("请给现有系统增加候选人推荐功能。按职位对简历排序，复用已有的匹配规则和权限检查，确保原来的上传、匹配和对话仍能使用。", "Add candidate recommendations to this project. Rank résumés for a job using the existing scoring and access rules. Check that uploads, matching and chat still work."),
      tr('切换岗位，看第一名是否变化。换个账号，确认看不到原来的简历。','Switch jobs and check who ranks first. A second account should see none of the first user’s résumés.')],
    ['interview', tr('排查错误回答','Debug a wrong answer'), tr('已有面试查询功能','Existing interview tracker'),
      tr("用户反馈 AI 助手查到的面试进度不对。请先写测试复现问题，再核对查了谁、返回了什么、助手怎么回答，修复后重跑测试。", "The assistant reported the wrong interview stage. Reproduce it in a failing test. Check whose record it read, what the service returned and what the assistant said. Fix the cause and rerun the tests."),
      tr('用同一 runId 查看 Trace。缺少记录时标明未知，修复前后跑同一条测试。','Look up the runId in Elpis Trace. Flag missing evidence and run the same test before and after the fix.')],
  ];
  return `<section class="wrap coding-prompt">
  <p class="kicker">${tr('人力资源应用实战','HR WORKFLOWS')}</p>
  <div class="section-head">
    <h2>${tr('把开发任务交给 Codex','What to ask Codex')}</h2>
    <a href="${guide}#guide/collaboration.md">${tr('查看项目演练','Open walkthrough')} ${icon('arrow')}</a>
  </div>
  <div class="task-grid">
    ${tasks.map(([id, title, context, prompt, check]) => `<article>
      <p class="context">${context}</p>
      <h3>${title}</h3>
      ${request(id, title, prompt, tr)}
      <p class="task-check">${icon('tick')}${check}</p>
    </article>`).join('\n    ')}
  </div>
  <p class="setup">${tr('新建项目需要 Node.js 22.12+、npm 9+ 和安装权限。把', 'For a new project, use Node.js 22.12+, npm 9+ and permission to install packages. Share the ')}<a href="${guide}#guide/quick-start.md">${tr('快速开始','quick start')}</a>${tr('发给 Codex。已有项目沿用锁文件。',' with Codex. Keep the lockfile in existing projects.')}</p>
</section>`;
}

function hero({guide,tr,en,root}) {
  const rings = tr('星环彼岸','Beyond the rings');
  const pause = tr('暂停星空','Pause sky');
  return `<section class="cosmos">
  <canvas data-sky hidden aria-hidden="true"></canvas>
  <div class="intro wrap">
    <div class="intro-links">
      <a class="preview-link" href="${guide}#guide/quick-start.md"><i></i>${tr('开发者快速开始','Developer quick start')} ${icon('right')}</a>
      <a class="changes-link" href="${tr('#changelog.md',repo+'/releases')}"${en ? ' ' + external : ''}>${tr('更新日志','Release notes')} ${icon(en ? 'out' : 'arrow')}</a>
    </div>
    <h1>Elpis</h1>
    <p class="pitch">${tr('<span>为 Coding Agent 打造的</span> <span><strong>AI 全栈</strong> 开发框架</span>', 'A <strong>full-stack AI</strong> framework built for coding agents')}</p>
    <p class="motto">${tr('<span>当 AI 赋予我们穿越星际的速度，</span><span>Elpis 让我们始终知道方向。</span>', 'Beyond Code. <br>Guided by Elpis.')}</p>
    <div class="go">
      <a href="${root}${en ? 'en/' : ''}tutorial/index.html">${tr('从空目录做项目','Start from scratch')} ${icon('arrow')}</a>
      <a href="#applications">${icon('grid')} Applications</a>
    </div>
    <div class="command"><code>npm i @fsiaonma/elpis</code><button type="button" data-clip hidden aria-label="${tr('复制安装命令','Copy install command')}">${icon('copy')}${icon('tick')}</button><span role="status"></span></div>
  </div>
  <div class="orbit wrap" data-sky-controls hidden>
    <button type="button" data-next data-rings="${rings}" data-hole="${tr('引力之眼','Event horizon')}" data-tunnel="${tr('时空隧道','Spacetime')}" data-hope="${tr('星光汇聚','Hope')}" data-binary="${tr('双星黎明','Binary sunrise')}" aria-label="${tr('前往下一段航程','Next flyby')}"><span aria-live="polite">${rings}</span>${icon('right')}</button>
    <button type="button" data-pause="${pause}" data-play="${tr('播放星空','Play sky')}" aria-label="${pause}">${icon('pause')}${icon('play')}</button>
  </div>
</section>`;
}

function cards({en,root,tr,full}) {
  return applications.map(app => {
    const example = examples[app.id];
    const lang = en && app.localized ? '?lang=en' : '';
    const source = `${repo}-${app.id}/blob/main/`;
    const business = example.readme
      ? source + tr('README.zh-CN.md#','README.md#') + tr(...example.readme)
      : app.href + (app.id === 'radar' ? '' : 'site/') + 'business.html';
    const preview = root+'site/previews/'+app.id+'.webp';
    const image = `<img class="preview" src="${preview}" width="800" height="500" loading="lazy" decoding="async" alt="">`;
    const logo = renderProjectLogo(app.logo);
    const heading = full
      ? `${image}
    <div class="app-title">${logo}<div><h3>${app.en}</h3><p>${en ? 'elpis-'+app.id : app.name}</p></div>${icon('out')}</div>`
      : `<div class="app-brand">${logo}<span>${tr(app.en,app.category)}</span></div>
    <h3>${tr(app.name,app.en)}</h3>`;
    const card = `<a class="app-card" href="${app.href}${lang}" data-demo="${app.href}${example.demo}${lang}" target="_blank" rel="noopener noreferrer"${full ? '' : ' style="--accent:'+app.accent+'"'}>
    ${heading}
    <p class="purpose">${tr(app.purpose.join(full ? '' : '\n'),app.summary)}</p>${full ? '' : `
    <div class="app-window" aria-hidden="true">${image}</div>`}
  </a>`;
    return full ? `<article id="elpis-${app.id}">
    ${card}
    <details class="architecture">
      <summary><code>${example.id}</code>${tr('查看实现','Inside the app')}</summary>
      <p>${tr(...example.flow)}</p>
      <p>${tr(...example.check)}</p>
      <div><a href="${business}" ${external}>${tr('业务样例','Example')} ↗</a>
      <a href="${source}${example.source}" ${external}>${tr('源码','Source')} ↗</a>
      <a href="${source}elpis.capabilities.json" ${external}>${tr('能力声明','Manifest')} ↗</a></div>
    </details>
    <div class="detail-links"><a href="#elpis-${app.id}"># elpis-${app.id}</a><a href="${preview}" target="_blank" rel="noopener">${tr('查看大图','View image')} ${icon('out')}</a></div>
  </article>` : card;
  }).join('\n');
}

function viewer({root,tr}, version) {
  return `<dialog class="app-viewer" aria-labelledby="app-name">
  <div class="viewer-bar">
    <a data-project target="_blank" rel="noopener noreferrer" title="${tr('项目官网','Project website')}">${icon('globe')}<span id="app-name"></span></a>
    <a data-open target="_blank" rel="noopener noreferrer">${tr('新标签页打开','Open in new tab')} ${icon('out')}</a>
    <button type="button" autofocus aria-label="${tr('关闭示例','Close demo')}">${icon('close')}</button>
  </div>
  <div class="viewer-body"><span role="status">${tr('正在加载示例…','Loading demo…')}</span></div>
</dialog>
<script src="${root}site/viewer.js?v=${version}" defer></script>`;
}

function context(en, full) {
  const root = en ? '../../' : full ? '../' : './';
  const home = root+(en ? 'en/home/' : '')+'index.html';
  return {
    en, full, root, home, tr: (zh, english) => en ? english : zh,
    guide: en ? '../index.html' : full ? home : '',
    gallery: root + (en ? 'en/' : '') + 'applications/index.html',
  };
}

export function readerHeader(en) {
  const nav = header({
    ...context(en, false), reader: true, root: '../', guide: '',
    home: en ? './home/index.html' : '../index.html',
    gallery: en ? './applications/index.html' : '../applications/index.html',
  });
  return `<div class="site reader-nav">${nav}</div>`;
}

function starters({guide, tr}) {
  const modes = [
    ['web', 'Web', tr('只创建配置和 Web 开发指引，页面与接口由你定义。','Start with Web guidance. Define your own pages and APIs.')],
    ['agent', 'Agent', tr('只创建配置和 Agent 开发指引，工具与权限由你定义。','Start with Agent guidance. Define your own tools and permissions.')],
  ];
  return `<div class="starter-strip">
    <div>
      <h3>${tr('可选的空项目','Start an empty project')}</h3>
      <p>${tr('先预览。若出现示例文件，跳过初始化。仅空项目加', 'Preview first. Skip setup if you see samples. Only add')} <code>--write</code> ${tr('写入配置和 AGENTS.md。','to create settings and AGENTS.md.')}</p>
      <a href="${guide}#guide/codex-3.1.md">${tr('从创建到验证','From setup to verification')} ${icon('arrow')}</a>
    </div>
    <fieldset class="starter-picker">
      <legend>${tr('选择起步模板','Choose a starter')}</legend>
      ${modes.map(([id,label],i) => `<input type="radio" name="starter" id="starter-${id}"${i ? '' : ' checked'}><label for="starter-${id}">${label}</label>`).join('')}
      ${modes.map(([id,label,description]) => `<div class="starter-example" data-starter="${id}">
        <p>${description}</p>
        <div class="command"><code>node node_modules/<wbr>@fsiaonma/elpis/<wbr>starter/start.cjs ${id} my-${id}</code>
          <button type="button" data-clip hidden aria-label="${tr('复制预览命令','Copy preview command')} · ${label}">${icon('copy')}${icon('tick')}</button><span role="status"></span>
        </div>
      </div>`).join('')}
    </fieldset>
  </div>`;
}

function landing(ctx, {style, sky, script, viewerScript}) {
  const {root, tr, gallery} = ctx;
  return `<link rel="stylesheet" href="${root}site/site.css?v=${style}">
<div class="site">
${header(ctx)}
<div data-sky-src="${root}site/sky.js?v=${sky}">
<div role="main">
${hero(ctx)}
<section class="wrap getting-started">
  <p class="kicker">${tr('从一个小应用开始','GET STARTED')}</p>
  <h2>${tr('做一个 Web 应用，或给它加上 AI 助手','Build a Web app or add an AI assistant')}</h2>
  <p class="lead">${tr('用 Vue 写页面，用 NestJS 写接口。给应用加上 AI 助手时，页面和对话可以共用同一套业务逻辑和权限检查。','Build pages with Vue and APIs with NestJS. Your dashboard and chat assistant can call the same service and share its permission checks.')}</p>
  ${starters(ctx)}
</section>
<section class="wrap getting-started">
  <p class="kicker">${tr('可选的 Codex Skill','OPTIONAL CODEX SKILLS')}</p>
  <h2>${tr('让 Codex 开发功能、排查问题和验证修复','Build, debug and verify changes with Codex')}</h2>
  <p class="skills-intro"><a href="${ctx.guide}#guide/assistant.md">${tr('安装四个 Skill','Install the four skills')} ${icon('arrow')}</a> ${tr('重开会话。新项目先按 SDD 写规格、定方案、拆任务。','Start a new session. New projects start with SDD — a spec, a plan and tasks.')}</p>
  <div class="skill-list">
    <article><h3>${tr("开发项目","Start a project")}</h3>${request(null,tr("开发项目","Start a project"),tr("$elpis-dev 帮我建一个员工管理系统，能新增员工、调岗，支持只读账号。","$elpis-dev Build an employee directory with transfers and a read-only role."),tr)}</article>
    <article><h3>${tr("排查慢请求","Investigate latency")}</h3>${request(null,tr("排查慢请求","Investigate latency"),tr("$elpis-observe 调岗很慢。用脱敏日志查这次请求，告诉我时间花在哪。","$elpis-observe A transfer was slow. Use redacted logs to locate the delay."),tr)}</article>
    <article><h3>${tr("检查权限","Check access")}</h3>${request(null,tr("检查权限","Check access"),tr("$elpis-security 用测试账号检查只读用户能否删除员工，核对数据有没有变化。","$elpis-security Test a read-only account’s delete request. Did any records change?"),tr)}</article>
    <article><h3>${tr("验证修复","Verify a fix")}</h3>${request(null,tr("验证修复","Verify a fix"),tr("$elpis-eval 调岗后刷新又回到原部门。先复现，再用同一用例验证修复。","$elpis-eval Transfers disappear on refresh. Reproduce the bug and retest the fix."),tr)}</article>
  </div>
</section>
${scenarios(ctx)}
<section class="wrap showcase" id="applications">
  <div class="section-head"><h2>Applications</h2><a href="${gallery}">${tr('查看全部','View all')} ${icon('arrow')}</a></div>
  <div class="app-grid">${cards(ctx)}</div>
</section>
${workflow(icon('arrow'),ctx)}
</div>
<footer class="wrap">Elpis · MIT <a href="${tr('./read/index.html','../index.html')}">${tr('静态指南','Developer guide')}</a></footer>
${viewer(ctx,viewerScript)}
</div>
</div>
<script defer src="${root}site/site.js?v=${script}"></script>`;
}

function metadata(base, {en,full,tutorial}) {
  const zh = new URL(tutorial ? 'tutorial/' : full ? 'applications/' : '',base);
  const english = new URL(tutorial ? 'en/tutorial/' : full ? 'en/applications/' : 'en/home/',base);
  return `<link rel="canonical" href="${en ? english : zh}">
  <link rel="alternate" hreflang="zh-CN" href="${zh}">
  <link rel="alternate" hreflang="en" href="${english}">
  <link rel="alternate" hreflang="x-default" href="${zh}">`;
}

async function standalone(ctx, assets) {
  const {en, full, root, guide, home, tr, tutorial} = ctx;
  const path = tutorial ? (en ? 'en/tutorial/' : 'tutorial/') : full ? (en ? 'en/applications/' : 'applications/') : 'en/home/';
  const title = tutorial ? tr('从空目录做报修网页 · Elpis 与 Codex 开发教程','From an empty folder to a repair app · Elpis tutorial') : full ? tr('Applications · Elpis 应用展示','Applications · Elpis') : 'Elpis · A full-stack AI framework built for coding agents';
  const description = tutorial ? tr('从空文件夹出发，逐步比较直接用 Codex 和配合 Elpis 开发。用自己的需求试一遍，验证跨户权限，用 SSH 部署到 Linux，按请求号查错并回退。','Start in an empty folder and compare Codex alone with Elpis. Try your own idea, test access, deploy to Linux over SSH, investigate a failed request and roll back.') : full ? tr(`体验 ${applications.length} 个 Elpis 应用，从商品海报制作、育儿计划到谈判预演和心理支持，查看业务样例和源码。`,`Explore ${applications.length} Elpis apps, from product posters and play plans to negotiation practice and teen support. Try the demos and browse the source.`) : 'Build TypeScript apps with Vue and NestJS, connect AI assistants to existing services and check permissions and answers with repeatable tests.';
  const html = `<!doctype html>
<html lang="${tr('zh-CN','en')}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  ${metadata(assets.base,ctx)}
  <link rel="icon" href="${root}assets/favicon.svg">
  ${full || tutorial ? `<link rel="stylesheet" href="${root}site/site.css?v=${assets.style}">` : '<style>body{margin:0;background:#050811}</style>'}${tutorial ? `
  <link rel="stylesheet" href="${root}site/tutorial.css?v=${assets.lessonStyle}">` : ''}
</head>
${tutorial ? `<body class="site lessons">
${header(ctx)}
${shop(ctx, icon)}
<script defer src="${root}site/site.js?v=${assets.script}"></script>` : full ? `<body class="site collection">
${header(ctx)}
<main class="wrap">
  <h1>Applications</h1>
  <p>${tr(`用 Elpis 构建的 ${applications.length} 个应用涵盖商品设计、旅行规划和知识检索等场景。点击卡片全屏体验，展开「查看实现」了解业务规则和源码。`,`Explore ${applications.length} apps built with Elpis, from product design and trip planning to knowledge search. Select a card for a full-screen demo or expand “Inside the app” to see the business rules and source code.`)}</p>
  <div class="app-grid">${cards(ctx)}</div>
</main>
<footer class="wrap"><a href="${home}">${tr('返回首页','Back home')}</a><a href="${guide}#guide/quick-start.md">${tr('快速开始','Get started')}</a></footer>
${viewer(ctx,assets.viewerScript)}` : '<body>\n'+landing(ctx, assets)}
</body>
</html>
`;
  const dir = new URL('../'+path,import.meta.url);
  await mkdir(dir, {recursive:true});
  await writeFile(new URL('index.html',dir),html);
}

export async function renderSite(html, assetVersion, base) {
  const assets = {
    base,
    style: await assetVersion('site/site.css'),
    lessonStyle: await assetVersion('site/tutorial.css'),
    script: await assetVersion('site/site.js'),
    viewerScript: await assetVersion('site/viewer.js'),
    sky: await assetVersion('site/sky.js'),
  };
  for (const ctx of [context(false,true), context(true,true), context(true,false)]) {
    await standalone(ctx, assets);
  }
  for (const en of [false, true]) {
    const ctx = context(en, true);
    await standalone({...ctx, full:false, tutorial:true}, assets);
  }
  // Plain links remain usable if scripts are disabled or blocked.
  const markup = landing(context(false,false),assets)
    .replace(/href="(#[^"]+\.md(?:#[^"]+)?)"/g, (_, route) => {
      const chapter = route.split('#')[1];
      const fallback = chapter === 'ai/overview.md' ? './ai/overview.md' : './read/index.html#'+chapter;
      return `href="${fallback}" data-route="${route}"`;
    });
  const meta = metadata(base, context(false,false));
  if (!html.includes('<!-- site-meta -->') || !html.includes('<!-- landing -->')) throw Error('Missing site markers');
  html = html.replace(/<!-- site-meta -->[\s\S]*?<!-- \/site-meta -->/, () => `<!-- site-meta -->\n  ${meta}\n  <!-- /site-meta -->`);
  return html.replace(/<!-- landing -->[\s\S]*?<!-- \/landing -->/, () => `<!-- landing -->\n${markup}\n<!-- /landing -->`);
}
