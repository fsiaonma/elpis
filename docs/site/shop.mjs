import { cases } from './shop-cases.mjs';

// Keep each comparison about the same outcome. Copy only what the reader sees.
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
    <div class="result">${tr('北店试算','Preview')}<output aria-live="polite">${tr('还差 3 把','Short by 3')}</output></div>
  </section>`;
}

function exercise(s, tr) {
  if (!s.lab) return '';
  const {heading, choices} = s.lab;
  return `<section class="shop-lab" aria-label="${heading}">
    <div class="lab-title">${heading} <span>${tr('离线结果回放','Offline results')}</span></div>
    <div class="lab-pick" hidden>${choices.map(([label]) => `<button type="button">${label}</button>`).join('')}</div>
    <div class="lab-results" aria-live="polite">${choices.map(([label,summary,value]) =>
      `<div><span>${label} · </span>${summary} <code>${value}</code></div>`).join('')}</div>
  </section>`;
}

export function shop({tr, root, guide}, icon) {
  const byId = cases(tr);
  const chapters = [
    [tr('开发查货台','Development'), ['1','2','3','agent']],
    [tr('接手与发布','Handoff and release'), ['7','8','infra','deploy']],
    [tr('排查问题','Investigation'), ['replicas','4','slow','scope']],
    [tr('修复与回退','Repair and recovery'), ['repair','upgrade','9']]
  ];
  const steps = chapters.flatMap(([group,ids]) => ids.map((id,index) => ({
    ...byId[id], id, group, start:index===0, progress:group+'  '+(index+1)+' / '+ids.length
  })));

  const copy = (text, label) => `<p>${escape(text)}</p>
    <button type="button" data-clip hidden>${icon('copy')}${label}</button><span role="status"></span>`;
  const extras = {
    2: ['ai/sandbox', 'Sandbox', tr('减法不需要沙箱。想试受限程序时，按文档只跑拒绝示例。应得到 SANDBOX_FORBIDDEN，启动容器 0 次。','Subtraction needs no sandbox. Try the denial example only. Look for SANDBOX_FORBIDDEN and zero containers started.')],
    3: ['ai/rag', 'RAG', tr('只有一条手册时直接展示即可。需要从多份手册找出处时，再试检索并核对引用是否属于 A1。','One line is enough here. When the store has many manuals, try retrieval and check that the citation belongs to A1.')],
    agent: ['ai/multi-agent','Multi-Agent',tr('需要向采购询问缺的 3 把何时能到时，再试 invoke_agent。只允许采购读到货时间，供应商断开就回答未知。','If the clerk needs an ETA for the missing 3, try invoke_agent. Only purchasing may read the ETA. A disconnected supplier leaves it unknown.')],
    7: ['guide/assistant','Codex Skills',tr('新对话也能直接读项目。想看四个 Skill 各自帮什么忙，再阅读安装指引。','A fresh chat can read the app directly. See the setup guide for the four optional Skills.')],
    slow: ['ai/trace-eval', 'Trace / Eval', tr('把运行步骤和最终回答分开检查。实际取数身份需要业务代码提供。','Inspect the run steps separately from the final answer. The application supplies the actual reader.')],
  };
  const extra = id => {
    if (id === '9') return `<details class="shop-skills"><summary>${tr('查看本机发布实测','See the test results')}</summary>
      <p>${tr('同一登录持续查北店 A1，按错版、升级、回退的顺序统计。用教程里的 15 句中文跟做，默认 Docker 路径分别成功 160、179、78 次。此前单独测试的 Deploy 路径分别成功 137、247、150 次。两次练习采样均无失败，未验证真实门店的可用性。','One login per switch kept checking A1 during a mismatch, upgrade and rollback. A run using all 15 Chinese prompts with Docker recorded 160, 179 and 78 successful probes. An earlier test with the optional Deploy tool recorded 137, 247 and 150. Both samples had zero failures. Real store availability remains untested.')}</p>
      <a href="https://github.com/fsiaonma/elpis/blob/main/examples/shop-lab/ops/release.js" target="_blank" rel="noopener noreferrer">${tr('查看发布与探测脚本','See release and probe code')} ↗</a></details>`;
    if (!extras[id]) return '';
    const [doc,name,description] = extras[id];
    return `<details class="shop-skills"><summary>${tr('选读','Optional')} · ${name}</summary>
      <p>${description}</p><a href="${guide}#${doc}.md">${tr('看相关文档','Read the docs')} ↗</a></details>`;
  };
  const article = (s,i) => `<article id="how-to-${s.id}" data-progress="${s.progress}" aria-labelledby="title-${i}">
    <h2 id="title-${i}">${s.title}</h2>
${i === 0 ? `    <div class="shop-start">
      <a href="${root}site/shop.zip" download="shop.zip"><svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>${tr('下载练习包','Download lab')} <small>ZIP</small></a>
      <p>${s.action}</p>
    </div>` : `    <p class="shop-action">${s.action}</p>`}
    <div class="shop-difference"><strong>${tr('差别在哪','What changes')}</strong><p>${escape(s.difference)}</p></div>
${exercise(s, tr)}
    <div class="shop-prompts" data-compare>
      <section class="shop-plain">
        <h3>${tr('直接和 Codex 聊','Codex alone')}${i === 0 ? `<small>${tr('另开空目录对照','Separate empty folder')}</small>` : ''}</h3>
        ${copy(s.plain, tr('复制普通说法','Copy prompt'))}
      </section>
      <section class="shop-elpis">
        <h3><img src="${root}assets/favicon.svg" width="20" height="20" alt="">${tr('用 Elpis 跟做','Codex with Elpis')}</h3>
        ${copy(s.elpis, tr('复制给 Codex','Copy for Codex'))}
      </section>
    </div>
    <div class="shop-check"><strong>${icon('tick')}${tr('你来验证','Try it')}</strong><p>${escape(s.check)}</p></div>
${s.id === '9' ? `<div class="shop-kit">${tr('生产前还要验证正式账号、共享会话、真实库存、可信 HTTPS、备份恢复与真机访问。请勿公开本练习的故障版。','Before production verify accounts, shared sessions, real stock, trusted HTTPS, backups and phone access. Keep the training fault private.')}</div>` : ''}
    <details class="shop-help">
      <summary>${tr('卡住了？再问一句','Stuck? Try a follow-up')}</summary>
      ${copy(s.help, tr('复制补充说明','Copy follow-up'))}
    </details>
    <details class="shop-skills shop-instructions">
      <summary>${i === 0 ? tr('为什么一句话就能启动？查看环境和命令','How does one sentence work? Setup and commands') : tr('查看这一步的操作和命令','See the steps and commands')}</summary>
      <p>${escape(s.commands)}</p>
      <p>${escape(s.notes)}</p>
${i === 0 ? `      <a href="https://github.com/fsiaonma/elpis/tree/main/examples/shop-lab" target="_blank" rel="noopener noreferrer">${tr('查看源码和项目说明','See source and project instructions')} ↗</a>` : ''}
    </details>
${extra(s.id)}
  </article>`;
  return `<main class="wrap shop" id="how-to">
  <div class="shop-intro">
    <div>
      <small>ELPIS 3.1 <i></i> ${tr('本机 Docker 实战 · 模拟数据','LOCAL DOCKER · SAMPLE DATA')}</small>
      <h1>${tr('两家店的 AI 查货台','A two-store stock desk')}</h1>
      <p>${tr('顾客要买 10 把锤子。北店有 7 把，南店有 3 把。做出查货助手，发布到本机，再追查一次用错店员身份的订单，修复并回退。','A customer wants 10 hammers. North has 7, South has 3. Build and deploy a local assistant, trace a mixed-up order, fix it and roll back.')}</p>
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
        <a class="shop-shortcut" href="#how-to-scope">${tr('排查一次串号','Investigate a mix-up')} ${icon('arrow')}</a>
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
